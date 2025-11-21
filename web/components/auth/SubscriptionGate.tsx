'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import { Lock, Sparkles } from 'lucide-react';

export function SubscriptionGate({ 
  children, 
  requiredTier 
}: { 
  children: React.ReactNode;
  requiredTier?: 'essential' | 'pro';
}) {
  const { user } = useAuth();
  const supabase = createClient();
  const router = useRouter();
  const [hasSubscription, setHasSubscription] = useState<boolean | null>(null);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkSubscription();
    } else {
      router.push('/login');
    }
  }, [user]);

  const checkSubscription = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    setHasSubscription(!!data);
    if (data) {
      setSubscriptionTier(data.tier);
    }
    setLoading(false);
  };

  const hasRequiredTier = () => {
    if (!requiredTier) return hasSubscription;
    if (!subscriptionTier) return false;
    if (requiredTier === 'pro') {
      return subscriptionTier === 'pro';
    }
    return subscriptionTier === 'essential' || subscriptionTier === 'pro';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Checking subscription...</p>
        </div>
      </div>
    );
  }

  if (!hasRequiredTier()) {
    const isProRequired = requiredTier === 'pro';
    const currentTier = subscriptionTier;
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50 p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full"
        >
          <Card className="text-center">
            <div className="flex justify-center mb-6">
              <div className="p-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full">
                <Lock className="w-12 h-12 text-white" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              {isProRequired && currentTier === 'essential' 
                ? 'Pro Tier Required' 
                : 'Subscription Required'}
            </h2>
            <p className="text-gray-600 mb-6">
              {isProRequired && currentTier === 'essential' 
                ? 'This feature is available exclusively for Pro tier subscribers. Upgrade to unlock advanced analytics, personalized routines, and enhanced share cards.'
                : 'SmileScore is a subscription-only service. Subscribe to access all features including AI analysis, routines, and progress tracking.'}
            </p>
            <div className="space-y-3">
              <Button
                onClick={() => router.push('/pricing')}
                size="lg"
                className="w-full"
              >
                <Sparkles className="w-5 h-5 mr-2 inline" />
                {isProRequired && currentTier === 'essential' ? 'Upgrade to Pro' : 'View Plans'}
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push('/app')}
                className="w-full"
              >
                Back to App
              </Button>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  return <>{children}</>;
}

