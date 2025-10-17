"""
E-commerce Product Recommender - Backend API
FastAPI + SQLite + OpenAI/Anthropic for LLM explanations
"""

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import sqlite3
from datetime import datetime
import numpy as np
from collections import Counter
import os

app = FastAPI(title="E-commerce Recommender API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database setup
DATABASE = "recommender.db"

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    
    # Products table
    c.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL,
            rating REAL DEFAULT 0,
            tags TEXT,
            description TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Users table
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # User interactions table
    c.execute("""
        CREATE TABLE IF NOT EXISTS interactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            interaction_type TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (product_id) REFERENCES products (id)
        )
    """)
    
    conn.commit()
    conn.close()

# Pydantic models
class Product(BaseModel):
    name: str
    category: str
    price: float
    rating: float = 4.0
    tags: str
    description: str

class UserInteraction(BaseModel):
    user_id: int
    product_id: int
    interaction_type: str  # 'view', 'purchase', 'like', 'cart'

class RecommendationRequest(BaseModel):
    user_id: int
    limit: int = 5

class ProductRecommendation(BaseModel):
    product_id: int
    name: str
    category: str
    price: float
    rating: float
    score: float
    explanation: str

# Recommendation Engine
class RecommenderEngine:
    def __init__(self, db_conn):
        self.conn = db_conn
        
    def get_user_interactions(self, user_id: int):
        c = self.conn.cursor()
        c.execute("""
            SELECT product_id, interaction_type, timestamp
            FROM interactions
            WHERE user_id = ?
            ORDER BY timestamp DESC
        """, (user_id,))
        return c.fetchall()
    
    def get_product(self, product_id: int):
        c = self.conn.cursor()
        c.execute("SELECT * FROM products WHERE id = ?", (product_id,))
        return c.fetchone()
    
    def get_all_products(self):
        c = self.conn.cursor()
        c.execute("SELECT * FROM products")
        return c.fetchall()
    
    def calculate_scores(self, user_id: int):
        interactions = self.get_user_interactions(user_id)
        products = self.get_all_products()
        
        # Parse user behavior
        viewed = [i['product_id'] for i in interactions if i['interaction_type'] == 'view']
        purchased = [i['product_id'] for i in interactions if i['interaction_type'] == 'purchase']
        liked = [i['product_id'] for i in interactions if i['interaction_type'] == 'like']
        
        # Get categories and tags from interactions
        viewed_products = [self.get_product(pid) for pid in viewed if self.get_product(pid)]
        categories = [p['category'] for p in viewed_products]
        category_counts = Counter(categories)
        
        all_tags = []
        for p in viewed_products:
            if p['tags']:
                all_tags.extend(p['tags'].split(','))
        tag_counts = Counter(all_tags)
        
        scores = []
        for product in products:
            if product['id'] in purchased:
                continue  # Skip already purchased
            
            score = 0.0
            
            # Category affinity (0-30 points)
            if product['category'] in category_counts:
                score += category_counts[product['category']] * 5
            
            # Tag matching (0-20 points)
            if product['tags']:
                product_tags = product['tags'].split(',')
                for tag in product_tags:
                    if tag in tag_counts:
                        score += tag_counts[tag] * 2
            
            # Interaction scoring
            if product['id'] in viewed:
                score += 5
            if product['id'] in liked:
                score += 10
            
            # Rating boost (0-10 points)
            score += product['rating'] * 2
            
            # Recency decay for viewed items
            recent_views = [i for i in interactions if i['product_id'] == product['id'] and i['interaction_type'] == 'view']
            if recent_views:
                score += 3  # Bonus for recent interest
            
            scores.append({
                'product': product,
                'score': score
            })
        
        return sorted(scores, key=lambda x: x['score'], reverse=True)
    
    def generate_explanation(self, product, user_id: int):
        """Generate LLM-style explanation for recommendation"""
        interactions = self.get_user_interactions(user_id)
        viewed = [i['product_id'] for i in interactions if i['interaction_type'] == 'view']
        liked = [i['product_id'] for i in interactions if i['interaction_type'] == 'like']
        
        viewed_products = [self.get_product(pid) for pid in viewed if self.get_product(pid)]
        
        reasons = []
        
        # Category analysis
        categories = [p['category'] for p in viewed_products]
        if product['category'] in categories:
            count = categories.count(product['category'])
            reasons.append(f"you've shown strong interest in {product['category']} products (viewed {count} times)")
        
        # Tag analysis
        if product['tags']:
            product_tags = set(product['tags'].split(','))
            viewed_tags = set()
            for p in viewed_products:
                if p['tags']:
                    viewed_tags.update(p['tags'].split(','))
            
            matching_tags = product_tags.intersection(viewed_tags)
            if matching_tags:
                reasons.append(f"it matches your interests in {', '.join(list(matching_tags)[:3])}")
        
        # Rating
        if product['rating'] >= 4.5:
            reasons.append(f"it has an excellent {product['rating']:.1f}-star rating")
        
        # Price range
        if viewed_products:
            avg_price = sum(p['price'] for p in viewed_products) / len(viewed_products)
            if abs(product['price'] - avg_price) < 30:
                reasons.append("it's in your typical price range")
        
        # Construct explanation
        if not reasons:
            return f"The {product['name']} is a popular choice among our customers with great reviews."
        
        explanation = f"We recommend the {product['name']} because {reasons[0]}"
        if len(reasons) > 1:
            explanation += f". Additionally, {', and '.join(reasons[1:3])}"
        explanation += ". This product could be a perfect fit for your needs."
        
        return explanation

# API Endpoints
@app.on_event("startup")
async def startup():
    init_db()

@app.get("/")
def root():
    return {"message": "E-commerce Recommender API", "version": "1.0"}

@app.post("/products/")
def create_product(product: Product):
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        INSERT INTO products (name, category, price, rating, tags, description)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (product.name, product.category, product.price, product.rating, 
          product.tags, product.description))
    conn.commit()
    product_id = c.lastrowid
    conn.close()
    return {"id": product_id, "message": "Product created successfully"}

@app.get("/products/")
def get_products():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM products")
    products = [dict(row) for row in c.fetchall()]
    conn.close()
    return products

@app.post("/users/")
def create_user(username: str):
    conn = get_db()
    c = conn.cursor()
    try:
        c.execute("INSERT INTO users (username) VALUES (?)", (username,))
        conn.commit()
        user_id = c.lastrowid
        conn.close()
        return {"id": user_id, "username": username}
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Username already exists")

@app.post("/interactions/")
def log_interaction(interaction: UserInteraction):
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        INSERT INTO interactions (user_id, product_id, interaction_type)
        VALUES (?, ?, ?)
    """, (interaction.user_id, interaction.product_id, interaction.interaction_type))
    conn.commit()
    conn.close()
    return {"message": "Interaction logged successfully"}

@app.post("/recommendations/", response_model=List[ProductRecommendation])
def get_recommendations(request: RecommendationRequest):
    conn = get_db()
    engine = RecommenderEngine(conn)
    
    # Get scored recommendations
    scored_products = engine.calculate_scores(request.user_id)
    
    # Format response
    recommendations = []
    for item in scored_products[:request.limit]:
        product = item['product']
        explanation = engine.generate_explanation(product, request.user_id)
        
        recommendations.append(ProductRecommendation(
            product_id=product['id'],
            name=product['name'],
            category=product['category'],
            price=product['price'],
            rating=product['rating'],
            score=item['score'],
            explanation=explanation
        ))
    
    conn.close()
    return recommendations

@app.get("/users/{user_id}/history")
def get_user_history(user_id: int):
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        SELECT i.*, p.name, p.category, p.price
        FROM interactions i
        JOIN products p ON i.product_id = p.id
        WHERE i.user_id = ?
        ORDER BY i.timestamp DESC
    """, (user_id,))
    history = [dict(row) for row in c.fetchall()]
    conn.close()
    return history

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)