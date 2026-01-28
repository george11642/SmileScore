'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { CheckCircle2, Sparkles, Camera, Home, Settings, XCircle } from 'lucide-react';

type SessionStatus = 'loading' | 'verified' | 'error';

function SubscriptionSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    if (!sessionId) {
      setError('Missing session ID');
      setStatus('error');
      return;
    }

    // Verify the session by checking Supabase subscription
    const verifySession = async () => {
      try {
        // Import at runtime to avoid client-side issues
        const { createClient } = await import('@/lib/supabase/client');
        const supabase = createClient();

        // Poll for subscription (webhook may take a moment)
        let attempts = 0;
        const maxAttempts = 10;
        const pollInterval = 1000; // 1 second

        while (attempts < maxAttempts) {
          const { data: subscription, error } = await supabase
            .from('subscriptions')
            .select('id, status')
            .eq('status', 'active')
            .maybeSingle();

          if (subscription) {
            setStatus('verified');
            return;
          }

          if (error && error.code !== 'PGRST116') {
            throw error;
          }

          // Wait before next attempt
          await new Promise(resolve => setTimeout(resolve, pollInterval));
          attempts++;
        }

        throw new Error('Subscription not found after payment. The webhook may still be processing.');
      } catch (err: any) {
        console.error('Session verification error:', err);
        setError(err.message || 'Failed to verify payment session');
        setStatus('error');
      }
    };

    verifySession();
  }, [sessionId]);

  if (status === 'loading') {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-cyan-50 to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 dark:border-teal-400 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Verifying your subscription...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (status === 'error') {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-cyan-50 to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 p-4">
          <Card className="max-w-md w-full text-center">
            <div className="mb-4">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h1 className="text-2xl font-bold mb-2 text-gray-900 dark:text-gray-100">
                Verification Failed
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                {error || 'Unable to verify your payment session. Please contact support if you were charged.'}
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Button onClick={() => router.push('/dashboard')} className="w-full">
                Go to Dashboard
              </Button>
              <Button variant="outline" onClick={() => router.push('/dashboard/subscription')} className="w-full">
                Check Subscription
              </Button>
            </div>
          </Card>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-to-br from-teal-50 via-cyan-50 to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          {/* Celebration Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="w-24 h-24 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg"
            >
              <CheckCircle2 className="w-12 h-12 text-white" />
            </motion.div>
            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-4xl sm:text-5xl font-bold mb-4 bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent"
            >
              Welcome to SmileScore Pro! 🎉
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-lg text-gray-600 dark:text-gray-400"
            >
              Your subscription is now active. Start tracking your oral hygiene journey today!
            </motion.p>
          </motion.div>

          {/* Main Content Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card className="mb-6">
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-2 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400 px-4 py-2 rounded-full mb-4">
                  <Sparkles className="w-4 h-4" />
                  <span className="text-sm font-semibold">Subscription Active</span>
                </div>
                <p className="text-gray-600 dark:text-gray-400">
                  You now have access to all Pro features including unlimited AI analyses, personalized routines, and detailed progress tracking.
                </p>
              </div>

              {/* Primary CTAs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <Link href="/dashboard" className="w-full">
                  <Button className="w-full" size="lg">
                    <Home className="w-5 h-5 mr-2" />
                    Go to Dashboard
                  </Button>
                </Link>
                <Link href="/dashboard/analysis" className="w-full">
                  <Button variant="secondary" className="w-full" size="lg">
                    <Camera className="w-5 h-5 mr-2" />
                    Start Your First Analysis
                  </Button>
                </Link>
              </div>

              {/* App Store Download Section */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4 text-center">
                  Download our mobile app for the best experience
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
                  <a
                    href="https://apps.apple.com/app/smilescore"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900/85 border border-gray-200 dark:border-slate-800 px-4 py-2.5 rounded-lg hover:opacity-90 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                    aria-label="Download on the App Store"
                  >
                    <svg className="w-5 h-5 text-black dark:text-white flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                    </svg>
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] leading-none text-gray-600 dark:text-gray-300">Download on the</span>
                      <span className="text-xs font-semibold leading-tight text-black dark:text-white">App Store</span>
                    </div>
                  </a>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.smilescore.smilescore"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900/85 border border-gray-200 dark:border-slate-800 px-4 py-2.5 rounded-lg hover:opacity-90 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                    aria-label="Get it on Google Play"
                  >
                    <svg className="w-5 h-5 text-black dark:text-white flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                    </svg>
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] leading-none text-gray-600 dark:text-gray-300">Get it on</span>
                      <span className="text-xs font-semibold leading-tight text-black dark:text-white">Google Play</span>
                    </div>
                  </a>
                </div>
              </div>
            </Card>

            {/* Manage Subscription Link */}
            <div className="text-center">
              <Link
                href="/dashboard/subscription"
                className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
              >
                <Settings className="w-4 h-4" />
                Manage Subscription
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default function SubscriptionSuccessPage() {
  return (
    <Suspense fallback={
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 via-cyan-50 to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 dark:border-teal-400 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading...</p>
          </div>
        </div>
      </ProtectedRoute>
    }>
      <SubscriptionSuccessContent />
    </Suspense>
  );
}

