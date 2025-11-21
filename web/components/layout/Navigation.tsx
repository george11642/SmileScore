'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Smile, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function Navigation() {
  const { user } = useAuth();
  const supabase = createClient();
  const [hasSubscription, setHasSubscription] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkSubscription();
    } else {
      setHasSubscription(false);
      setLoading(false);
    }
  }, [user]);

  const checkSubscription = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('subscriptions')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    setHasSubscription(!!data);
    setLoading(false);
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 backdrop-blur-md border-b border-teal-100/50 dark:border-gray-700 shadow-sm" role="navigation" aria-label="Main navigation">
      <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4">
        <div className="flex items-center justify-between h-6">
          <Link href="/" className="flex items-center space-x-0.5 text-xs font-bold text-teal-600 dark:text-teal-400 hover:scale-105 transition-transform" aria-label="SmileScore Home">
            <div className="w-3 h-3 bg-gradient-to-br from-teal-500 via-cyan-500 to-blue-500 rounded flex items-center justify-center shadow-sm">
              <Smile className="w-1.5 h-1.5 text-white" aria-hidden="true" />
            </div>
            <span className="font-display font-bold bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent text-xs">
              SmileScore
            </span>
          </Link>
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            <Link href="/#features" className="font-medium text-xs transition-all duration-200 text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400">
              Features
            </Link>
            <Link href="/pricing" className="font-medium text-xs transition-all duration-200 text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400">
              Pricing
            </Link>
            {!loading && hasSubscription && (
              <Link href="/dashboard/affiliate" className="font-medium text-xs transition-all duration-200 text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400">
                Affiliate Dashboard
              </Link>
            )}
            <Link href="/login" className="font-medium text-xs transition-all duration-200 text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400">
              Sign In
            </Link>
            <Link href="/pricing" className="bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-500 dark:to-cyan-500 text-white px-2 py-0.5 rounded-lg hover:from-teal-700 hover:to-cyan-700 dark:hover:from-teal-600 dark:hover:to-cyan-600 transition-all duration-200 font-semibold text-xs shadow-md hover:shadow-lg transform hover:-translate-y-0.5">
              Get Started
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-0.5 text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
            aria-label="Toggle mobile menu"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        </div>
      </div>
    </nav>
  );
}

