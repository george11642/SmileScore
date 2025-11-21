'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { BookOpen, Video, Lock, CheckCircle2 } from 'lucide-react';

type EducationalContent = {
  id: string;
  title: string;
  content_type: 'article' | 'video';
  content: string;
  category: string;
  tags: string[];
  is_pro_only: boolean;
};

type ContentProgress = {
  content_id: string;
  completed: boolean;
};

export default function LearnPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [content, setContent] = useState<EducationalContent[]>([]);
  const [progress, setProgress] = useState<Record<string, ContentProgress>>({});
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);

  const categories = [
    { value: 'brushing_technique', label: 'Brushing Technique' },
    { value: 'flossing_tips', label: 'Flossing Tips' },
    { value: 'understanding_score', label: 'Understanding Your Score' },
    { value: 'when_to_see_dentist', label: 'When to See a Dentist' },
    { value: 'basics', label: 'Oral Hygiene Basics' },
  ];

  useEffect(() => {
    if (user) {
      loadSubscriptionTier();
      loadContent();
      loadProgress();
    }
  }, [user]);

  const loadSubscriptionTier = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
      setSubscriptionTier(data.tier);
    }
  };

  const loadContent = async () => {
    if (!user) return;

    let query = supabase
      .from('educational_content')
      .select('*')
      .order('display_order', { ascending: true });

    if (selectedCategory) {
      query = query.eq('category', selectedCategory);
    }

    const { data } = await query;

    if (data) {
      setContent(data);
    }
    setLoading(false);
  };

  const loadProgress = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('user_content_progress')
      .select('content_id, completed')
      .eq('user_id', user.id);

    if (data) {
      const progressMap: Record<string, ContentProgress> = {};
      data.forEach((p) => {
        progressMap[p.content_id] = { content_id: p.content_id, completed: p.completed };
      });
      setProgress(progressMap);
    }
  };

  useEffect(() => {
    if (user) {
      loadContent();
    }
  }, [selectedCategory, user]);

  const canAccess = (item: EducationalContent) => {
    if (!item.is_pro_only) return true;
    return subscriptionTier === 'pro';
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading content...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Educational Content
            </h1>
            <p className="text-gray-600">
              Learn about proper oral hygiene techniques and best practices
            </p>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                selectedCategory === null
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              All Categories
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
            {content.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link href={`/learn/${item.id}`}>
                  <Card
                    hover
                    className={`h-full ${
                      !canAccess(item) ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      {item.content_type === 'article' ? (
                        <BookOpen className="w-6 h-6 text-blue-600" />
                      ) : (
                        <Video className="w-6 h-6 text-purple-600" />
                      )}
                      {progress[item.id]?.completed && (
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                      )}
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{item.title}</h3>
                    <div className="flex items-center gap-2 mb-3">
                      <Badge size="sm">
                        {categories.find((c) => c.value === item.category)?.label || item.category}
                      </Badge>
                      {item.is_pro_only && (
                        <Badge variant="info" size="sm" className="bg-purple-600 text-white">
                          <Lock className="w-3 h-3 mr-1 inline" />
                          Pro
                        </Badge>
                      )}
                    </div>
                    {!canAccess(item) && (
                      <p className="text-sm text-gray-500 mt-2">
                        Upgrade to Pro to access this content
                      </p>
                    )}
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>

          {content.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>No content available in this category</p>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}

