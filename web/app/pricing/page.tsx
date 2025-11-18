'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import Link from 'next/link';

// These should be configured in Stripe Dashboard
const PRICING = {
  essential: {
    monthly: { priceId: 'price_essential_monthly', price: '$9.99' },
    yearly: { priceId: 'price_essential_yearly', price: '$99.99' },
  },
  pro: {
    monthly: { priceId: 'price_pro_monthly', price: '$19.99' },
    yearly: { priceId: 'price_pro_yearly', price: '$199.99' },
  },
};

export default function PricingPage() {
  const { user } = useAuth();
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState<string | null>(null);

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
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <MedicalDisclaimer className="mb-8" />

        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Choose Your Plan</h1>
          <p className="text-xl text-gray-600">
            Improve your oral hygiene with AI-powered guidance
          </p>
        </div>

        <div className="flex justify-center mb-8">
          <div className="inline-flex rounded-md shadow-sm">
            <button
              onClick={() => setBillingPeriod('monthly')}
              className={`px-6 py-3 rounded-l-md ${
                billingPeriod === 'monthly'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingPeriod('yearly')}
              className={`px-6 py-3 rounded-r-md ${
                billingPeriod === 'yearly'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Yearly
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 max-w-4xl mx-auto">
          {/* Essential Tier */}
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold mb-4">Essential</h2>
            <div className="mb-6">
              <span className="text-4xl font-bold">{PRICING.essential[billingPeriod].price}</span>
              <span className="text-gray-600">/{billingPeriod === 'monthly' ? 'month' : 'year'}</span>
            </div>
            <ul className="space-y-3 mb-8">
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Limited AI analyses per month</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Standard routines and habit tracking</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Basic charts and score history</span>
              </li>
            </ul>
            <button
              onClick={() => handleSubscribe('essential')}
              disabled={loading === 'essential'}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading === 'essential' ? 'Loading...' : 'Get Started'}
            </button>
          </div>

          {/* Pro Tier */}
          <div className="bg-white rounded-lg shadow-lg p-8 border-2 border-blue-500">
            <div className="text-center mb-2">
              <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                POPULAR
              </span>
            </div>
            <h2 className="text-2xl font-bold mb-4">Pro</h2>
            <div className="mb-6">
              <span className="text-4xl font-bold">{PRICING.pro[billingPeriod].price}</span>
              <span className="text-gray-600">/{billingPeriod === 'monthly' ? 'month' : 'year'}</span>
            </div>
            <ul className="space-y-3 mb-8">
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Unlimited AI analyses (fair use)</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Advanced AI recommendations</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Personalized routine tuning</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Detailed analytics and comparisons</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Enhanced share cards</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span>Priority support</span>
              </li>
            </ul>
            <button
              onClick={() => handleSubscribe('pro')}
              disabled={loading === 'pro'}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading === 'pro' ? 'Loading...' : 'Get Started'}
            </button>
          </div>
        </div>

        {!user && (
          <div className="text-center mt-8">
            <p className="text-gray-600">
              Already have an account?{' '}
              <Link href="/login" className="text-blue-600 hover:text-blue-500">
                Sign in
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

