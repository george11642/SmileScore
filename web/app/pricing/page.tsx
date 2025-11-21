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
const PRICING = {
  essential: {
    monthly: { priceId: process.env.NEXT_PUBLIC_PRICE_ESSENTIAL_MONTHLY || 'price_1SUxZzGTPAW6nCkWIUFyB3Mh', price: '$9.99' },
    yearly: { priceId: process.env.NEXT_PUBLIC_PRICE_ESSENTIAL_YEARLY || 'price_1SUxa0GTPAW6nCkWnhZ7Z8bS', price: '$99.99' },
  },
  pro: {
    monthly: { priceId: process.env.NEXT_PUBLIC_PRICE_PRO_MONTHLY || 'price_1SUxa2GTPAW6nCkWMTInTgkw', price: '$19.99' },
    yearly: { priceId: process.env.NEXT_PUBLIC_PRICE_PRO_YEARLY || 'price_1SUxa2GTPAW6nCkW51rJ1aTi', price: '$199.99' },
  },
};

const essentialFeatures = [
  { icon: Camera, text: 'Limited AI analyses per month', description: 'Get 10 detailed oral hygiene assessments monthly' },
  { icon: Sparkles, text: 'Standard routines and habit tracking', description: 'Access to basic hygiene routines and progress tracking' },
  { icon: BarChart3, text: 'Basic charts and score history', description: 'View your improvement trends over time' },
];

const proFeatures = [
  { icon: Zap, text: 'Unlimited AI analyses (fair use)', description: 'Take as many photos as you need for comprehensive tracking' },
  { icon: Sparkles, text: 'Advanced AI recommendations', description: 'Get personalized insights and detailed feedback' },
  { icon: TrendingUp, text: 'Personalized routine tuning', description: 'AI-optimized routines based on your progress' },
  { icon: BarChart3, text: 'Detailed analytics and comparisons', description: 'Advanced charts, trends, and before/after comparisons' },
  { icon: Share2, text: 'Enhanced share cards', description: 'Customizable progress cards with advanced styling' },
  { icon: HeadphonesIcon, text: 'Priority support', description: 'Get help faster with dedicated support channels' },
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
        import('@/lib/utils/referral-tracking').then(({ trackReferralClick }) => {
          trackReferralClick(referralCode).catch((error) => {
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

  const handleSubscribe = async (tier: 'essential' | 'pro') => {
    setLoading(tier);
    try {
      const priceId = PRICING[tier][billingPeriod].priceId;
      const url = user ? '/api/stripe/create-checkout' : '/signup';

      if (!user) {
        window.location.href = url;
        return;
      }

      const response = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tier,
          priceId,
          referralCode: new URLSearchParams(window.location.search).get('ref'),
        }),
      });

      const data = await response.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('Failed to create checkout session');
      }
    } catch (error) {
      console.error('Subscription error:', error);
      alert('Failed to start checkout. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className="min-h-screen" role="main">
      {/* Navigation Header */}
      <Navigation />
      {/* Spacer for fixed header */}
      <div className="h-7"></div>

      <div className="max-w-6xl mx-auto py-3 px-2">
        <h1 className="text-xl sm:text-2xl font-bold mb-2 text-center text-gray-900 dark:text-gray-100">
          Simple, Transparent Pricing
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3 text-center max-w-2xl mx-auto">
          Start free, upgrade anytime. Cancel anytime with no hidden fees.
        </p>
        
        {/* Monthly/Annual Toggle */}
        <div className="flex justify-center items-center gap-1.5 mb-3">
          <span className={`text-sm font-semibold ${billingPeriod === 'monthly' ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'}`}>
            Monthly
          </span>
          <button
            onClick={() => setBillingPeriod(billingPeriod === 'monthly' ? 'yearly' : 'monthly')}
            className={`relative inline-flex h-2.5 w-5 items-center rounded-full transition-colors ${
              billingPeriod === 'yearly'
                ? 'bg-teal-600 dark:bg-teal-500'
                : 'bg-gray-300 dark:bg-gray-600'
            }`}
          >
            <span
              className={`inline-block h-1.5 w-1.5 transform rounded-full bg-white transition-transform ${
                billingPeriod === 'yearly' ? 'translate-x-2.5' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className={`text-sm font-semibold ${billingPeriod === 'yearly' ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'}`}>
            Annual
          </span>
          {billingPeriod === 'yearly' && (
            <span className="ml-0.5 px-1.5 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-sm font-semibold rounded-full">
              Save 17%
            </span>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-2 mb-4">
          {/* Essential Tier */}
          <div
            className="border-2 rounded-lg p-2 relative bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-md"
            itemScope
            itemType="https://schema.org/Offer"
          >
            <div className="text-lg mb-1" aria-hidden="true">
              ⭐
            </div>
            <h3 className="text-base font-semibold mb-0.5 text-gray-900 dark:text-gray-100" itemProp="name">
              Essential
            </h3>
            <div className="mb-1.5">
              <span className="text-lg font-bold text-gray-900 dark:text-gray-100" itemProp="price">
                {billingPeriod === 'yearly' ? PRICING.essential.yearly.price : PRICING.essential.monthly.price}
              </span>
              <span className="text-[10px] text-gray-600 dark:text-gray-400" itemProp="priceCurrency" content="USD">
                {billingPeriod === 'yearly' ? '/year' : '/month'}
              </span>
            </div>
            <ul className="space-y-0.5 mb-2">
              {essentialFeatures.map((feature, idx) => (
                <li key={idx} className="flex items-start">
                  <span className="text-green-500 dark:text-green-400 mr-0.5 text-[10px]">✓</span>
                  <div>
                    <span className="text-[10px] text-gray-700 dark:text-gray-300 font-medium">{feature.text}</span>
                    <p className="text-[10px] text-gray-600 dark:text-gray-400">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              onClick={() => handleSubscribe('essential')}
              disabled={loading !== null}
              className="w-full text-center px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600"
            >
              {loading === 'essential' ? 'Processing...' : 'Get Started'}
            </button>
          </div>

          {/* Pro Tier */}
          <div
            className="border-2 rounded-lg p-2 relative bg-white dark:bg-gray-800 border-teal-500 dark:border-teal-400 shadow-xl scale-105"
            itemScope
            itemType="https://schema.org/Offer"
          >
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-teal-600 dark:bg-teal-500 text-white px-1.5 py-0.5 rounded-full text-[10px] font-semibold">
              RECOMMENDED
            </div>
            <div className="text-lg mb-1" aria-hidden="true">
              🚀
            </div>
            <h3 className="text-base font-semibold mb-0.5 text-gray-900 dark:text-gray-100" itemProp="name">
              Pro
            </h3>
            <div className="mb-1.5">
              <span className="text-lg font-bold text-gray-900 dark:text-gray-100" itemProp="price">
                {billingPeriod === 'yearly' ? PRICING.pro.yearly.price : PRICING.pro.monthly.price}
              </span>
              <span className="text-[10px] text-gray-600 dark:text-gray-400" itemProp="priceCurrency" content="USD">
                {billingPeriod === 'yearly' ? '/year' : '/month'}
              </span>
            </div>
            <ul className="space-y-0.5 mb-2">
              {proFeatures.map((feature, idx) => (
                <li key={idx} className="flex items-start">
                  <span className="text-green-500 dark:text-green-400 mr-0.5 text-[10px]">✓</span>
                  <div>
                    <span className="text-[10px] text-gray-700 dark:text-gray-300 font-medium">{feature.text}</span>
                    <p className="text-[10px] text-gray-600 dark:text-gray-400">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              onClick={() => handleSubscribe('pro')}
              disabled={loading !== null}
              className="w-full text-center px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed bg-teal-600 dark:bg-teal-500 text-white hover:bg-teal-700 dark:hover:bg-teal-600"
            >
              {loading === 'pro' ? 'Processing...' : 'Get Started'}
            </button>
          </div>
        </div>

        {/* Pricing FAQ Section */}
        <FAQ
          title="Pricing Questions?"
          description="Find answers to common questions about our plans and billing"
          items={[
            {
              question: "How many AI analyses do I get per plan?",
              answer: "The Essential plan includes 10 AI analyses per month, perfect for regular tracking. The Pro plan offers unlimited analyses within fair use limits, so you can track your progress as often as you need without worrying about running out."
            },
            {
              question: "What if I run out of analyses?",
              answer: "If you're on the Essential plan and need more analyses, you can upgrade to the Pro plan at any time from your subscription dashboard. Pro subscribers get unlimited analyses, so you'll never run out."
            },
            {
              question: "Can I cancel my subscription anytime?",
              answer: "Yes, absolutely! You can cancel your subscription at any time with no penalties or fees. Your subscription will remain active until the end of your current billing period, and you'll continue to have access to all features until then."
            },
            {
              question: "Do you offer discounts for annual plans?",
              answer: "Yes! We offer annual plans that save you 17% compared to monthly billing. When you select the yearly option, you'll see the discounted rate automatically applied. Annual plans are perfect for committed users who want to save money long-term."
            },
            {
              question: "What payment methods do you accept?",
              answer: "We accept all major credit cards, debit cards, and other payment methods through Stripe Checkout. This includes Visa, Mastercard, American Express, and more. All payments are processed securely through Stripe's encrypted payment system."
            },
            {
              question: "Is there a free trial?",
              answer: "SmileScore is a subscription-only service with no freemium model. However, you can cancel anytime with no penalties, so you can try the service risk-free. If you're not satisfied, simply cancel before your next billing cycle."
            },
            {
              question: "Can I upgrade or downgrade my plan?",
              answer: "Yes! You can upgrade or downgrade your plan at any time from your subscription dashboard. When you upgrade, you'll get immediate access to the new features. When you downgrade, the change will take effect at the start of your next billing cycle."
            },
            {
              question: "What happens if I exceed my analysis limit?",
              answer: "If you're on the Essential plan and reach your monthly limit, you'll need to wait until the next month or upgrade to Pro for unlimited analyses. We'll notify you when you're approaching your limit so you can plan accordingly."
            }
          ]}
        />

        {/* Bottom CTA */}
        <div className="text-center">
          {!user && (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-2 shadow-md max-w-md mx-auto border border-teal-100 dark:border-gray-700">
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
