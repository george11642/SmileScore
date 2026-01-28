'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/context';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { FAQ } from '@/components/homepage/FAQ';
import { Navigation } from '@/components/layout/Navigation';
import {
  Camera,
  Sparkles,
  TrendingUp,
  BarChart3,
  Share2,
  HeadphonesIcon,
  Check,
  Zap,
  Crown,
  Star,
  ArrowRight,
  Smile
} from 'lucide-react';

// Stripe Price IDs (from Stripe Dashboard)
// Trim whitespace and newlines from environment variables
const PRICING = {
  monthly: {
    priceId: (process.env.NEXT_PUBLIC_PRICE_MONTHLY || 'price_1SUxZzGTPAW6nCkWIUFyB3Mh').trim().replace(/\s+/g, ''),
    price: '$9.99'
  },
  yearly: {
    priceId: (process.env.NEXT_PUBLIC_PRICE_YEARLY || 'price_1SUxa0GTPAW6nCkWnhZ7Z8bS').trim().replace(/\s+/g, ''),
    price: '$59.99',
    trial: '7-day free trial'
  },
};

const features = [
  { icon: Camera, text: 'AI-powered oral hygiene analysis', description: 'Get comprehensive assessments from multiple photo angles' },
  { icon: Sparkles, text: 'Personalized routines and habit tracking', description: 'AI-optimized routines based on your progress and goals' },
  { icon: BarChart3, text: 'Detailed analytics and progress tracking', description: 'View your improvement trends, scores, and habit correlations over time' },
  { icon: TrendingUp, text: 'Smart routine suggestions', description: 'Get recommendations when your routine needs adjustment' },
  { icon: Share2, text: 'Shareable progress cards', description: 'Create and share your improvement journey' },
  { icon: HeadphonesIcon, text: 'Priority support', description: 'Get help when you need it' },
];

export default function PricingPage() {
  const { user } = useAuth();
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState<string | null>(null);

  // Track referral clicks (once per visitor) - client-side only
  useEffect(() => {
    // Guard for SSR - only run on client
    if (typeof window === 'undefined') return;

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const referralCode = urlParams.get('ref');

      if (referralCode) {
        Promise.all([
          import('@/lib/utils/referral-tracking'),
          import('@/lib/utils/affiliate-redirect')
        ]).then(([{ trackReferralClick }, { redirectAfterAffiliateClick }]) => {
          trackReferralClick(referralCode, () => {
            // Redirect after successful tracking
            redirectAfterAffiliateClick(referralCode);
          }).catch((error) => {
            // Silently fail - don't show errors to users
            console.debug('Referral tracking failed:', error);
          });
        }).catch((error) => {
          // Silently fail if module import fails
          console.debug('Referral tracking module load failed:', error);
        });
      }
    } catch (error) {
      // Silently fail on any errors
      console.debug('Referral tracking error:', error);
    }
  }, []);

  const handleSubscribe = async () => {
    setLoading('subscribe');
    try {
      const priceId = PRICING[billingPeriod].priceId;
      const url = user ? '/api/stripe/create-checkout' : '/signup';

      if (!user) {
        window.location.href = url;
        return;
      }

      // Use edge function instead of API route
      const { invokeFunction } = await import('@/lib/supabase/functions');
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;

      const data = await invokeFunction<{ sessionId: string; url: string }>('stripe-checkout', {
        tier: 'pro', // Default tier for single pricing
        priceId,
        referralCode: new URLSearchParams(window.location.search).get('ref'),
        successUrl: `${baseUrl}/dashboard/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/pricing?canceled=true`,
      });

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('Failed to create checkout session: No URL returned');
      }
    } catch (error: any) {
      console.error('Subscription error:', error);
      const errorMessage = error.message || 'Failed to start checkout. Please try again.';
      alert(errorMessage);
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className="min-h-screen" role="main">
      {/* Navigation Header */}
      <Navigation />

      <div className="max-w-6xl mx-auto pt-6 sm:pt-8 pb-6 px-3 sm:px-4">
        <h1 className="text-lg sm:text-xl md:text-2xl font-bold mb-2 text-center text-gray-900 dark:text-gray-100">
          Simple, Transparent Pricing
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-4 sm:mb-5 text-center max-w-2xl mx-auto">
          Start free, upgrade anytime. Cancel anytime with no hidden fees.
        </p>

        {/* Monthly/Annual Toggle */}
        <div className="flex justify-center items-center gap-2 sm:gap-1.5 mb-4 sm:mb-5">
          <span className={`text-xs sm:text-sm font-semibold ${billingPeriod === 'monthly' ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'}`}>
            Monthly
          </span>
          <button
            onClick={() => setBillingPeriod(billingPeriod === 'monthly' ? 'yearly' : 'monthly')}
            className={`relative inline-flex h-6 w-11 sm:h-2.5 sm:w-5 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${billingPeriod === 'yearly'
                ? 'bg-teal-600 dark:bg-teal-500'
                : 'bg-gray-300 dark:bg-gray-600'
              }`}
            aria-label="Toggle billing period"
          >
            <span
              className={`inline-block h-4 w-4 sm:h-1.5 sm:w-1.5 transform rounded-full bg-white transition-transform ${billingPeriod === 'yearly' ? 'translate-x-6 sm:translate-x-2.5' : 'translate-x-1 sm:translate-x-0.5'
                }`}
            />
          </button>
          <span className={`text-xs sm:text-sm font-semibold ${billingPeriod === 'yearly' ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'}`}>
            Annual
          </span>
          {billingPeriod === 'yearly' && (
            <span className="ml-1 sm:ml-0.5 px-2 py-0.5 sm:px-1.5 sm:py-0.5 bg-gradient-to-r from-green-100 to-emerald-100 dark:from-green-900/40 dark:to-emerald-900/40 text-green-700 dark:text-green-400 text-xs sm:text-sm font-semibold rounded-full shadow-sm">
              Save 50%
            </span>
          )}
        </div>

        <div className="flex justify-center mb-4 sm:mb-6">
          {/* Single Pricing Tier */}
          <motion.div
            className="border-2 rounded-xl p-3 sm:p-4 relative bg-gradient-to-br from-white to-teal-50/30 dark:from-slate-900/95 dark:to-slate-800/95 border-teal-500 dark:border-teal-400 shadow-xl max-w-2xl w-full transition-all duration-300 hover:shadow-2xl hover:border-teal-400 dark:hover:border-teal-300"
            itemScope
            itemType="https://schema.org/Offer"
            whileHover={{ y: -4, scale: 1.01 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-2 sm:mb-3 gap-3">
              <div className="text-center md:text-left flex-1">
                <div className="text-2xl sm:text-3xl mb-1" aria-hidden="true">
                  🚀
                </div>
                <h3 className="text-xl sm:text-2xl font-semibold mb-1 text-gray-900 dark:text-gray-100" itemProp="name">
                  SmileScore
                </h3>
                <div>
                  <span className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100" itemProp="price">
                    {billingPeriod === 'yearly' ? PRICING.yearly.price : PRICING.monthly.price}
                  </span>
                  <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 ml-1.5 sm:ml-2" itemProp="priceCurrency" content="USD">
                    {billingPeriod === 'yearly' ? '/year' : '/month'}
                  </span>
                  {billingPeriod === 'yearly' && (
                    <span className="block text-xs sm:text-sm text-teal-600 dark:text-teal-400 font-medium mt-1">
                      Includes 7-day free trial
                    </span>
                  )}
                </div>
              </div>
              <motion.button
                onClick={handleSubscribe}
                disabled={loading !== null}
                className="w-full md:w-auto text-center px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg text-sm sm:text-base font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-500 dark:to-cyan-500 text-white hover:from-teal-700 hover:to-cyan-700 dark:hover:from-teal-600 dark:hover:to-cyan-600 shadow-lg hover:shadow-xl"
                whileHover={{ scale: loading === null ? 1.02 : 1 }}
                whileTap={{ scale: loading === null ? 0.98 : 1 }}
              >
                {loading === 'subscribe' ? 'Processing...' : 'Get Started'}
              </motion.button>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-0">
              {features.map((feature, idx) => (
                <li key={idx} className="flex items-start">
                  <span className="text-green-500 dark:text-green-400 mr-2 text-sm sm:text-base flex-shrink-0 mt-0.5">✓</span>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 font-medium block">{feature.text}</span>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 leading-relaxed">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Pricing FAQ Section */}
        <FAQ
          title="Pricing Questions?"
          description="Find answers to common questions about our plans and billing"
          items={[
            {
              question: "How many AI analyses do I get?",
              answer: "You get unlimited AI analyses within fair use limits, so you can track your progress as often as you need without worrying about running out."
            },
            {
              question: "Can I cancel my subscription anytime?",
              answer: "Yes, absolutely! You can cancel your subscription at any time with no penalties or fees. Your subscription will remain active until the end of your current billing period, and you'll continue to have access to all features until then."
            },
            {
              question: "Do you offer discounts for annual plans?",
              answer: "Yes! We offer annual plans that save you 50% compared to monthly billing. When you select the yearly option, you'll see the discounted rate automatically applied. Annual plans are perfect for committed users who want to save money long-term."
            },
            {
              question: "What payment methods do you accept?",
              answer: "We accept all major credit cards, debit cards, and other payment methods through Stripe Checkout. This includes Visa, Mastercard, American Express, and more. All payments are processed securely through Stripe's encrypted payment system."
            },
            {
              question: "Is there a free trial?",
              answer: "Yes! Our annual plan includes a 7-day free trial. You won't be charged until after the trial period ends, and you can cancel anytime during the trial at no cost. For monthly plans, you can cancel anytime with no penalties if you're not satisfied."
            },
            {
              question: "What features are included?",
              answer: "Your subscription includes AI-powered oral hygiene analysis, personalized routines and habit tracking, detailed analytics and progress tracking, smart routine suggestions, shareable progress cards, and priority support."
            }
          ]}
        />

        {/* Bottom CTA */}
        <div className="text-center">
          {!user && (
            <div className="bg-white dark:bg-slate-900/80 rounded-lg p-2 shadow-md max-w-md mx-auto border border-teal-100 dark:border-slate-800">
              <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                Already have an account?
              </p>
              <Link href="/login">
                <Button variant="outline" className="w-full sm:w-auto text-xs px-3 py-1.5">
                  Sign in
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
