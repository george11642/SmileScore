'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProductCard } from '@/components/products/ProductCard';
import { ContextualRecommendation } from '@/components/products/ContextualRecommendation';
import { getRecommendedProductIds } from '@/lib/products/recommendationEngine';
import { motion } from 'framer-motion';
import { ShoppingBag, Sparkles } from 'lucide-react';

type Product = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  affiliate_link: string;
  image_url: string | null;
};

export default function ProductsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [products, setProducts] = useState<Product[]>([]);
  const [contextualProducts, setContextualProducts] = useState<Product[]>([]);
  const [recommendedProductIds, setRecommendedProductIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const categories = [
    { value: 'toothbrush_manual', label: 'Manual Toothbrushes' },
    { value: 'toothbrush_electric', label: 'Electric Toothbrushes' },
    { value: 'toothpaste_whitening', label: 'Whitening Toothpaste' },
    { value: 'toothpaste_sensitivity', label: 'Sensitivity Toothpaste' },
    { value: 'toothpaste_fluoride', label: 'Fluoride Toothpaste' },
    { value: 'toothpaste_natural', label: 'Natural Toothpaste' },
    { value: 'floss', label: 'Floss & Interdental Cleaners' },
    { value: 'mouthwash', label: 'Mouthwash' },
    { value: 'whitening', label: 'Whitening Products' },
  ];

  useEffect(() => {
    if (user) {
      loadProducts();
      loadContextualRecommendations();
      loadRecommendedProductIds();
    }
  }, [user, selectedCategory]);

  const loadRecommendedProductIds = async () => {
    if (!user) return;
    const ids = await getRecommendedProductIds(user.id);
    setRecommendedProductIds(new Set(ids));
  };

  const loadProducts = async () => {
    if (!user) return;

    let query = supabase
      .from('product_recommendations')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (selectedCategory) {
      query = query.eq('category', selectedCategory);
    }

    const { data } = await query;

    if (data) {
      setProducts(data);
    }
    setLoading(false);
  };

  const loadContextualRecommendations = async () => {
    if (!user) return;

    // Get user profile to determine recommendations
    const { data: profile } = await supabase
      .from('profiles')
      .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type')
      .eq('id', user.id)
      .single();

    if (!profile) return;

    const triggers: string[] = [];

    // Add triggers based on user profile
    if (profile.goals?.includes('whiter_teeth')) {
      triggers.push('whitening');
    }
    if (profile.sensitivity_concerns?.includes('sensitive_teeth')) {
      triggers.push('sensitivity');
    }
    if (profile.toothbrush_type === 'electric') {
      triggers.push('electric');
    }

    if (triggers.length > 0) {
      const { data } = await supabase
        .from('product_recommendations')
        .select('*')
        .eq('is_active', true)
        .contains('recommendation_triggers', triggers)
        .limit(3);

      if (data) {
        setContextualProducts(data);
      }
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading products...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Product Recommendations
            </h1>
            <p className="text-gray-600">
              Discover products that can help improve your oral hygiene
            </p>
          </div>

          {contextualProducts.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6"
            >
              <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
                <div className="flex items-center mb-4">
                  <Sparkles className="w-6 h-6 text-purple-600 mr-3" />
                  <h2 className="text-xl font-bold text-gray-900">Recommended for You</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {contextualProducts.map((product) => (
                    <ContextualRecommendation key={product.id} product={product} />
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-4">
                  * These recommendations are based on your profile and goals. We may earn a commission from purchases made through affiliate links.
                </p>
              </Card>
            </motion.div>
          )}

          <div className="mb-6 flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                selectedCategory === null
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              All Products
            </button>
            {categories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(cat.value)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  selectedCategory === cat.value
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <ProductCard 
                  product={product} 
                  isRecommended={recommendedProductIds.has(product.id)}
                />
              </motion.div>
            ))}
          </div>

          {products.length === 0 && (
            <Card>
              <div className="text-center py-12 text-gray-500">
                <ShoppingBag className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p>No products available in this category</p>
              </div>
            </Card>
          )}

          <Card className="mt-6 bg-blue-50 border-blue-200">
            <p className="text-sm text-gray-700">
              <strong>Affiliate Disclosure:</strong> Some product links are affiliate links. We may earn a commission if you make a purchase through these links. This helps support SmileScore and allows us to continue providing free educational content. All recommendations are based on our analysis of your oral hygiene needs.
            </p>
          </Card>
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

