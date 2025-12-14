'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { TrendingUp, DollarSign, ArrowRight } from 'lucide-react';

export default function AffiliateLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const supabase = createClient();

  // Check if user is already authenticated and has subscription
  useEffect(() => {
    const checkAuthAndSubscription = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session?.user) {
          // Check if user has subscription using client-side query
          try {
            const { data, error } = await supabase
              .from('subscriptions')
              .select('id, status, current_period_end')
              .eq('user_id', session.user.id)
              .eq('status', 'active')
              .maybeSingle();

            if (error && error.code !== 'PGRST116') {
              console.error('Error checking subscription:', error);
            } else if (data && data.status === 'active') {
              // Check if subscription has expired
              let hasValidSubscription = true;
              if (data.current_period_end) {
                const expirationDate = new Date(data.current_period_end);
                const now = new Date();
                if (expirationDate <= now) {
                  // Subscription has expired
                  hasValidSubscription = false;
                }
              }
              
              if (hasValidSubscription) {
                // User is authenticated and has valid subscription, redirect to affiliate dashboard
                router.push('/dashboard/affiliate');
                return;
              }
            }
          } catch (error) {
            console.error('Error checking subscription:', error);
          }
        }
      } catch (error) {
        console.error('Error checking auth:', error);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkAuthAndSubscription();
  }, [router, supabase]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (loginError) throw loginError;

      // After successful login, check subscription
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        try {
          const { data, error } = await supabase
            .from('subscriptions')
            .select('id, status, current_period_end')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .maybeSingle();

          if (error && error.code !== 'PGRST116') {
            console.error('Error checking subscription:', error);
            setError('Error checking subscription status. Please try again.');
            setLoading(false);
          } else if (data && data.status === 'active') {
            // Check if subscription has expired
            let hasValidSubscription = true;
            if (data.current_period_end) {
              const expirationDate = new Date(data.current_period_end);
              const now = new Date();
              if (expirationDate <= now) {
                // Subscription has expired
                hasValidSubscription = false;
              }
            }
            
            if (hasValidSubscription) {
              // User has valid subscription, redirect to affiliate dashboard
              router.push('/dashboard/affiliate');
              router.refresh();
            } else {
              // Subscription expired
              setError('Your subscription has expired. Please renew to access the affiliate dashboard.');
              setLoading(false);
            }
          } else {
            // User doesn't have subscription
            setError('You need an active subscription to access the affiliate dashboard. Please subscribe to continue.');
            setLoading(false);
          }
        } catch (subError) {
          console.error('Error checking subscription:', subError);
          setError('Error checking subscription status. Please try again.');
          setLoading(false);
        }
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during login');
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-violet-50 to-fuchsia-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Checking authentication...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-violet-50 to-fuchsia-50 dark:from-gray-900 dark:via-purple-900/20 dark:to-gray-900 flex items-center justify-center py-2 px-3 sm:px-4 relative overflow-x-hidden">
      {/* Background decorative elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-purple-400/20 to-violet-400/20 dark:from-purple-500/10 dark:to-violet-500/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-violet-400/20 to-fuchsia-400/20 dark:from-violet-500/10 dark:to-fuchsia-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="relative max-w-6xl w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
          {/* Left side - Branding and features */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="hidden lg:block order-2 lg:order-1"
          >
            <div className="text-center lg:text-left">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.6 }}
              >
                <div className="flex items-center justify-center lg:justify-start gap-2 mb-2">
                  <TrendingUp className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  <DollarSign className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-purple-600 to-violet-600 dark:from-purple-400 dark:to-violet-400 bg-clip-text text-transparent mb-1.5">
                  Affiliate Portal
                </h1>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Access your affiliate dashboard and track your earnings.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.6 }}
                className="space-y-1.5"
              >
                <div className="flex items-center space-x-2">
                  <div className="flex-shrink-0 w-5 h-5 bg-gradient-to-br from-purple-500 to-violet-600 rounded-full flex items-center justify-center">
                    <TrendingUp className="w-2.5 h-2.5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs text-gray-900 dark:text-gray-100">Track Earnings</h3>
                    <p className="text-xs text-gray-600 dark:text-gray-400">Monitor your commission and referrals</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <div className="flex-shrink-0 w-5 h-5 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-full flex items-center justify-center">
                    <DollarSign className="w-2.5 h-2.5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs text-gray-900 dark:text-gray-100">Manage Payouts</h3>
                    <p className="text-xs text-gray-600 dark:text-gray-400">Configure your payment preferences</p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <div className="flex-shrink-0 w-5 h-5 bg-gradient-to-br from-fuchsia-500 to-pink-600 rounded-full flex items-center justify-center">
                    <ArrowRight className="w-2.5 h-2.5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xs text-gray-900 dark:text-gray-100">Share & Earn</h3>
                    <p className="text-xs text-gray-600 dark:text-gray-400">Get your referral links and QR codes</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Right side - Login form */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-md mx-auto lg:mx-0 order-1 lg:order-2"
          >
            <div className="shadow-2xl rounded-xl p-3 bg-white dark:bg-gray-800">
              <div className="text-center mb-2">
                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3, duration: 0.5, type: "spring", stiffness: 200 }}
                >
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    <DollarSign className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-purple-600 to-violet-600 dark:from-purple-400 dark:to-violet-400 bg-clip-text text-transparent mb-1">
                    Affiliate Sign In
                  </h2>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    Access your affiliate dashboard
                  </p>
                </motion.div>
              </div>

              <form onSubmit={handleLogin} className="space-y-2">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-2 py-1 rounded text-xs"
                  >
                    {error}
                  </motion.div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <label htmlFor="email" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Email Address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:focus:ring-purple-400 focus:border-purple-500 dark:focus:border-purple-400 transition-colors bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <label htmlFor="password" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-purple-500 dark:focus:ring-purple-400 focus:border-purple-500 dark:focus:border-purple-400 transition-colors bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="flex items-center justify-between"
                >
                  <div className="text-xs">
                    <Link
                      href="/auth/reset-password"
                      className="font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
                    >
                      Forgot your password?
                    </Link>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                >
                  <Button
                    type="submit"
                    loading={loading}
                    className="w-full py-2 px-4 text-lg font-semibold flex items-center justify-center bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700"
                    size="sm"
                  >
                    {loading ? 'Signing in...' : 'Sign In'}
                    {!loading && <ArrowRight className="w-4 h-4 ml-1.5" />}
                  </Button>
                </motion.div>
              </form>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="mt-2 text-center space-y-2"
              >
                <p className="text-xs font-medium text-gray-900 dark:text-gray-100">
                  Regular user?{' '}
                  <Link href="/login" className="font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors underline">
                    Sign in here
                  </Link>
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Don't have an account?{' '}
                  <Link href="/signup" className="font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors underline">
                    Create one here
                  </Link>
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
