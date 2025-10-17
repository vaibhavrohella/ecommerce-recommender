import React, { useState, useEffect } from 'react';
import { ShoppingCart, TrendingUp, User, Star, ThumbsUp, Eye, Heart } from 'lucide-react';

// Simulated product catalog
const productCatalog = [
  { id: 1, name: "Wireless Headphones", category: "Electronics", price: 79.99, rating: 4.5, tags: ["audio", "wireless", "music"] },
  { id: 2, name: "Running Shoes", category: "Sports", price: 89.99, rating: 4.7, tags: ["fitness", "running", "outdoor"] },
  { id: 3, name: "Laptop Stand", category: "Office", price: 39.99, rating: 4.3, tags: ["workspace", "ergonomic", "desk"] },
  { id: 4, name: "Yoga Mat", category: "Sports", price: 29.99, rating: 4.6, tags: ["fitness", "yoga", "home"] },
  { id: 5, name: "Bluetooth Speaker", category: "Electronics", price: 49.99, rating: 4.4, tags: ["audio", "portable", "music"] },
  { id: 6, name: "Office Chair", category: "Office", price: 199.99, rating: 4.8, tags: ["workspace", "ergonomic", "comfort"] },
  { id: 7, name: "Smart Watch", category: "Electronics", price: 249.99, rating: 4.6, tags: ["fitness", "tech", "wearable"] },
  { id: 8, name: "Water Bottle", category: "Sports", price: 24.99, rating: 4.5, tags: ["hydration", "fitness", "outdoor"] },
  { id: 9, name: "Desk Lamp", category: "Office", price: 34.99, rating: 4.2, tags: ["lighting", "workspace", "desk"] },
  { id: 10, name: "Resistance Bands", category: "Sports", price: 19.99, rating: 4.4, tags: ["fitness", "strength", "home"] }
];

// Simulated user profiles
const userProfiles = {
  fitness: { views: [2, 4, 7, 8, 10], purchases: [2, 4], likes: [7, 8], name: "Fitness Enthusiast" },
  techie: { views: [1, 5, 7, 3, 9], purchases: [1, 7], likes: [5, 7], name: "Tech Lover" },
  professional: { views: [3, 6, 9, 1, 5], purchases: [3, 6], likes: [6, 9], name: "Office Professional" }
};

// Recommendation engine
const generateRecommendations = (userBehavior) => {
  const { views, purchases, likes } = userBehavior;
  
  // Calculate scores
  const scores = productCatalog.map(product => {
    let score = 0;
    
    // Already purchased - lower score
    if (purchases.includes(product.id)) score -= 10;
    
    // Viewed items - moderate interest
    if (views.includes(product.id)) score += 2;
    
    // Liked items - high interest
    if (likes.includes(product.id)) score += 5;
    
    // Category affinity
    const viewedProducts = productCatalog.filter(p => views.includes(p.id));
    const categoryCount = viewedProducts.filter(p => p.category === product.category).length;
    score += categoryCount * 3;
    
    // Tag similarity
    const viewedTags = viewedProducts.flatMap(p => p.tags);
    const tagMatches = product.tags.filter(tag => viewedTags.includes(tag)).length;
    score += tagMatches * 2;
    
    // Rating boost
    score += product.rating;
    
    return { ...product, score };
  });
  
  // Sort by score and return top 3
  return scores
    .filter(p => !purchases.includes(p.id))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
};

// LLM-style explanation generator
const generateExplanation = (product, userBehavior) => {
  const { views, purchases, likes } = userBehavior;
  const viewedProducts = productCatalog.filter(p => views.includes(p.id));
  
  let reasons = [];
  
  // Category affinity
  const categoryMatches = viewedProducts.filter(p => p.category === product.category);
  if (categoryMatches.length > 0) {
    reasons.push(`you've shown strong interest in ${product.category.toLowerCase()} products by viewing ${categoryMatches.length} similar items`);
  }
  
  // Tag similarity
  const viewedTags = viewedProducts.flatMap(p => p.tags);
  const matchingTags = product.tags.filter(tag => viewedTags.includes(tag));
  if (matchingTags.length > 0) {
    reasons.push(`it matches your interests in ${matchingTags.join(', ')}`);
  }
  
  // Liked products
  const likedProducts = productCatalog.filter(p => likes.includes(p.id));
  if (likedProducts.some(p => p.category === product.category)) {
    reasons.push(`it's in the same category as products you've liked`);
  }
  
  // Rating
  if (product.rating >= 4.5) {
    reasons.push(`it has an excellent customer rating of ${product.rating} stars`);
  }
  
  // Price consideration
  const avgViewedPrice = viewedProducts.reduce((sum, p) => sum + p.price, 0) / viewedProducts.length;
  if (Math.abs(product.price - avgViewedPrice) < 30) {
    reasons.push(`it's in your typical price range`);
  }
  
  const mainReason = reasons[0] || "it's a popular product in our catalog";
  const additionalReasons = reasons.slice(1, 3);
  
  let explanation = `We recommend the ${product.name} because ${mainReason}`;
  if (additionalReasons.length > 0) {
    explanation += `. Additionally, ${additionalReasons.join(', and ')}`;
  }
  explanation += `. This product could complement your existing interests perfectly.`;
  
  return explanation;
};

export default function EcommerceRecommender() {
  const [selectedProfile, setSelectedProfile] = useState('fitness');
  const [recommendations, setRecommendations] = useState([]);
  const [userBehavior, setUserBehavior] = useState(userProfiles.fitness);
  
  useEffect(() => {
    const behavior = userProfiles[selectedProfile];
    setUserBehavior(behavior);
    const recs = generateRecommendations(behavior);
    setRecommendations(recs);
  }, [selectedProfile]);
  
  const viewedProducts = productCatalog.filter(p => userBehavior.views.includes(p.id));
  const purchasedProducts = productCatalog.filter(p => userBehavior.purchases.includes(p.id));
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShoppingCart className="w-8 h-8 text-purple-600" />
              <h1 className="text-3xl font-bold text-gray-800">Smart Product Recommender</h1>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-purple-100 rounded-lg">
              <TrendingUp className="w-5 h-5 text-purple-600" />
              <span className="text-sm font-semibold text-purple-800">AI-Powered</span>
            </div>
          </div>
        </div>
        
        {/* User Profile Selector */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-5 h-5 text-gray-600" />
            <h2 className="text-xl font-bold text-gray-800">Select User Profile</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(userProfiles).map(([key, profile]) => (
              <button
                key={key}
                onClick={() => setSelectedProfile(key)}
                className={`p-4 rounded-lg border-2 transition-all ${
                  selectedProfile === key
                    ? 'border-purple-500 bg-purple-50 shadow-md'
                    : 'border-gray-200 hover:border-purple-300'
                }`}
              >
                <div className="font-semibold text-gray-800 mb-2">{profile.name}</div>
                <div className="text-sm text-gray-600 space-y-1">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4" />
                    <span>{profile.views.length} views</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4" />
                    <span>{profile.purchases.length} purchases</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4" />
                    <span>{profile.likes.length} likes</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
        
        {/* User Behavior Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Recently Viewed</h3>
            <div className="space-y-2">
              {viewedProducts.slice(0, 3).map(product => (
                <div key={product.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">{product.name}</span>
                  <span className="text-xs text-gray-500">{product.category}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Purchase History</h3>
            <div className="space-y-2">
              {purchasedProducts.map(product => (
                <div key={product.id} className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <span className="text-sm font-medium">{product.name}</span>
                  <span className="text-xs text-green-700 font-semibold">${product.price}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        
        {/* Recommendations */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center gap-2 mb-6">
            <Star className="w-6 h-6 text-yellow-500" />
            <h2 className="text-2xl font-bold text-gray-800">Personalized Recommendations</h2>
          </div>
          
          <div className="space-y-6">
            {recommendations.map((product, index) => (
              <div key={product.id} className="border-2 border-purple-200 rounded-xl p-6 hover:shadow-lg transition-all">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-purple-600 text-white px-3 py-1 rounded-full text-sm font-bold">
                        #{index + 1}
                      </span>
                      <h3 className="text-xl font-bold text-gray-800">{product.name}</h3>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full">
                        {product.category}
                      </span>
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                        <span className="font-semibold">{product.rating}</span>
                      </div>
                      <span className="text-2xl font-bold text-green-600">${product.price}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500 mb-1">Match Score</div>
                    <div className="text-3xl font-bold text-purple-600">{product.score.toFixed(1)}</div>
                  </div>
                </div>
                
                {/* LLM Explanation */}
                <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4 border-l-4 border-purple-500">
                  <div className="flex items-start gap-3">
                    <ThumbsUp className="w-5 h-5 text-purple-600 mt-1 flex-shrink-0" />
                    <div>
                      <div className="font-semibold text-purple-900 mb-2">Why we recommend this:</div>
                      <p className="text-gray-700 leading-relaxed">
                        {generateExplanation(product, userBehavior)}
                      </p>
                    </div>
                  </div>
                </div>
                
                <button className="w-full mt-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2">
                  <ShoppingCart className="w-5 h-5" />
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        </div>
        
        {/* Algorithm Info */}
        <div className="mt-6 bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-3">How It Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
            <div className="p-4 bg-blue-50 rounded-lg">
              <div className="font-semibold text-blue-900 mb-2">1. Behavioral Analysis</div>
              <p>Analyzes user views, purchases, and likes to understand preferences</p>
            </div>
            <div className="p-4 bg-green-50 rounded-lg">
              <div className="font-semibold text-green-900 mb-2">2. Smart Scoring</div>
              <p>Calculates relevance scores based on category affinity, tags, and ratings</p>
            </div>
            <div className="p-4 bg-purple-50 rounded-lg">
              <div className="font-semibold text-purple-900 mb-2">3. AI Explanations</div>
              <p>Generates personalized explanations for why each product is recommended</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}