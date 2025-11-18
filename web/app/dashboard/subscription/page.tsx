'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

type Subscription = {
  id: string;
  tier: 'essential' | 'pro';
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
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

    const { data } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (data) {
      setSubscription(data);
    }
    setLoading(false);
  };

  const handleManageSubscription = async () => {
    // Redirect to Stripe Customer Portal
    const response = await fetch('/api/stripe/create-portal', {
      method: 'POST',
    });

    const data = await response.json();
    if (data.url) {
      window.location.href = data.url;
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          {subscription ? (
            <div className="bg-white shadow rounded-lg p-8">
              <h1 className="text-3xl font-bold mb-6">Your Subscription</h1>

              <div className="space-y-4 mb-6">
                <div>
                  <span className="text-gray-600">Plan:</span>
                  <span className="ml-2 font-semibold capitalize">{subscription.tier}</span>
                </div>
                <div>
                  <span className="text-gray-600">Status:</span>
                  <span className="ml-2 font-semibold capitalize">{subscription.status}</span>
                </div>
                {subscription.current_period_end && (
                  <div>
                    <span className="text-gray-600">Renews:</span>
                    <span className="ml-2">
                      {new Date(subscription.current_period_end).toLocaleDateString()}
                    </span>
                  </div>
                )}
                {subscription.cancel_at_period_end && (
                  <div className="bg-yellow-50 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
                    Your subscription will cancel at the end of the current period.
                  </div>
                )}
              </div>

              <button
                onClick={handleManageSubscription}
                className="w-full px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Manage Subscription
              </button>
            </div>
          ) : (
            <div className="bg-white shadow rounded-lg p-8 text-center">
              <h1 className="text-3xl font-bold mb-4">No Active Subscription</h1>
              <p className="text-gray-600 mb-6">
                Subscribe to access all SmileScore features
              </p>
              <Link
                href="/pricing"
                className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                View Plans
              </Link>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}

