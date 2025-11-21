'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, Video, CheckCircle2 } from 'lucide-react';

type EducationalContent = {
  id: string;
  title: string;
  content_type: 'article' | 'video';
  content: string;
  category: string;
  tags: string[];
  is_pro_only: boolean;
};

export default function ContentViewerPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const supabase = createClient();
  const [content, setContent] = useState<EducationalContent | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.id && user) {
      loadContent();
    }
  }, [params.id, user]);

  const loadContent = async () => {
    if (!user || !params.id) return;

    const { data } = await supabase
      .from('educational_content')
      .select('*')
      .eq('id', params.id)
      .single();

    if (data) {
      setContent(data);

      // Check if already completed
      const { data: progress } = await supabase
        .from('user_content_progress')
        .select('completed')
        .eq('user_id', user.id)
        .eq('content_id', params.id)
        .single();

      if (progress) {
        setCompleted(progress.completed);
      }
    }

    setLoading(false);
  };

  const markAsViewed = async () => {
    if (!user || !content) return;

    await supabase.from('user_content_progress').upsert({
      user_id: user.id,
      content_id: content.id,
      viewed_at: new Date().toISOString(),
      completed: false,
    });
  };

  const markAsCompleted = async () => {
    if (!user || !content) return;

    await supabase.from('user_content_progress').upsert({
      user_id: user.id,
      content_id: content.id,
      viewed_at: new Date().toISOString(),
      completed: true,
    });

    setCompleted(true);
  };

  useEffect(() => {
    if (content && user) {
      markAsViewed();
    }
  }, [content, user]);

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

  if (!content) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <p className="text-gray-600">Content not found</p>
            <Button onClick={() => router.push('/learn')} className="mt-4">
              Back to Library
            </Button>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const ContentWrapper = content.is_pro_only ? SubscriptionGate : ({ children }: { children: React.ReactNode }) => <>{children}</>;

  return (
    <ProtectedRoute>
      <ContentWrapper requiredTier="pro">
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <Button variant="outline" onClick={() => router.push('/learn')} className="mb-6">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Library
            </Button>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <div className="mb-6">
                  <div className="flex items-center gap-3 mb-4">
                    {content.content_type === 'article' ? (
                      <BookOpen className="w-8 h-8 text-blue-600" />
                    ) : (
                      <Video className="w-8 h-8 text-purple-600" />
                    )}
                    <div className="flex-1">
                      <h1 className="text-3xl font-bold text-gray-900">{content.title}</h1>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge>{content.category.replace('_', ' ')}</Badge>
                        {content.is_pro_only && (
                          <Badge variant="info" className="bg-purple-600 text-white">
                            Pro Content
                          </Badge>
                        )}
                        {completed && (
                          <Badge variant="default" className="bg-green-600 text-white">
                            <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                            Completed
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="prose max-w-none">
                  {content.content_type === 'video' ? (
                    <div className="aspect-video mb-6">
                      <iframe
                        src={content.content}
                        className="w-full h-full rounded-lg"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div
                      className="text-gray-700 whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: content.content }}
                    />
                  )}
                </div>

                {!completed && (
                  <div className="mt-8 pt-6 border-t">
                    <Button onClick={markAsCompleted} className="bg-gradient-to-r from-blue-600 to-purple-600">
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Mark as Completed
                    </Button>
                  </div>
                )}
              </Card>
            </motion.div>
          </div>
        </div>
      </ContentWrapper>
    </ProtectedRoute>
  );
}

