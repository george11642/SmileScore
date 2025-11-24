'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { CheckCircle2, XCircle, Calendar, CreditCard, AlertTriangle } from 'lucide-react';

type Subscription = {
  id: string;
  tier: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  payment_provider?: string | null;
  revenuecat_customer_id?: string | null;
  stripe_customer_id?: string | null;
};

export default function SubscriptionPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadSubscription();
    }
  }, [user]);

  const loadSubscription = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id, tier, status, current_period_end, cancel_at_period_end, payment_provider, revenuecat_customer_id, stripe_customer_id')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      if (error) {
        // Handle 406 and other errors gracefully
        if (error.code === 'PGRST116' || error.message?.includes('406')) {
          // No subscription found or header issue - treat as no subscription
          console.warn('Subscription query issue:', error.message);
          setSubscription(null);
        } else {
          console.error('Error loading subscription:', error);
        }
      } else if (data) {
        setSubscription(data);
      }
    } catch (err: any) {
      console.error('Unexpected error loading subscription:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    // Check if this is a RevenueCat subscription (mobile native app purchase)
    if (subscription?.payment_provider === 'revenuecat' || subscription?.revenuecat_customer_id) {
      alert('This subscription was purchased through the mobile app. Please manage your subscription through your device\'s App Store (iOS) or Google Play Store (Android) settings.');
      return;
    }

    try {
      // Redirect to Stripe Customer Portal (for web purchases, including Expo web app)
      const response = await fetch('/api/stripe/create-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to create portal session: ${response.status}`);
      }

      const data = await response.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No portal URL returned');
      }
    } catch (error: any) {
      console.error('Portal creation error:', error);
      alert(`Failed to open subscription management: ${error.message || 'Unknown error'}`);
    }
  };

  // If no subscription, immediately redirect to pricing
  useEffect(() => {
    if (!loading && !subscription && user) {
      window.location.href = '/pricing';
    }
  }, [loading, subscription, user]);

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400 mx-auto"></div>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">Loading...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  // If no subscription, show paywall immediately (redirect will happen via useEffect)
  if (!subscription) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
          <div className="max-w-md w-full bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6 text-center">
            <XCircle className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2 text-gray-900 dark:text-gray-100">
              Subscription Required
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              SmileScore is a subscription-only service. Subscribe to access all features including AI analysis, routines, and progress tracking.
            </p>
            <Link
              href="/pricing"
              className="inline-block w-full px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white text-sm font-medium rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              View Plans
            </Link>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto">
          {subscription && (
            <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 sm:p-5">
              <h1 className="text-xl sm:text-2xl font-bold mb-4 text-gray-900 dark:text-gray-100">
                Your Subscription
              </h1>

              <div className="space-y-2.5 mb-4">
                <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">Plan</span>
                  </div>
                  <span className="text-sm font-semibold capitalize text-gray-900 dark:text-gray-100">
                    SmileScore
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    {subscription.status === 'active' ? (
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500" />
                    )}
                    <span className="text-sm text-gray-600 dark:text-gray-400">Status</span>
                  </div>
                  <span className="text-sm font-semibold capitalize text-gray-900 dark:text-gray-100">
                    {subscription.status}
                  </span>
                </div>

                {subscription.current_period_end && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                      <span className="text-sm text-gray-600 dark:text-gray-400">Renews</span>
                    </div>
                    <span className="text-sm text-gray-900 dark:text-gray-100">
                      {new Date(subscription.current_period_end).toLocaleDateString()}
                    </span>
                  </div>
                )}

                {subscription.cancel_at_period_end && (
                  <div className="mt-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-400 dark:border-yellow-600 text-yellow-700 dark:text-yellow-400 px-3 py-2 rounded text-xs flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    <span>Your subscription will cancel at the end of the current period.</span>
                  </div>
                )}
              </div>

              {subscription.payment_provider === 'revenuecat' || subscription.revenuecat_customer_id ? (
                <div className="w-full px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-md text-center">
                  Manage via App Store / Play Store
                </div>
              ) : (
                <button
                  onClick={handleManageSubscription}
                  className="w-full px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white text-sm font-medium rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                >
                  Manage Subscription
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}


