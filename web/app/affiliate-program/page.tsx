'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Smile, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Navigation } from '@/components/layout/Navigation';

export default function AffiliateProgramPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/20 relative overflow-x-hidden">
      {/* Enhanced Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gradient-to-br from-emerald-300/20 via-teal-300/20 to-cyan-300/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gradient-to-br from-purple-300/20 via-pink-300/20 to-rose-300/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
      </div>

      {/* Navigation Header */}
      <Navigation />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-1 sm:py-2 z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <Card className="p-2 sm:p-3 mb-2">
            <h1 className="text-lg sm:text-xl font-display font-bold text-gray-900 mb-1.5">SmileScore Affiliate Program</h1>
            <p className="text-[10px] sm:text-xs text-gray-600 mb-2">
              Earn recurring commissions by referring others to SmileScore. All active subscribers
              automatically become affiliates!
            </p>


            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">How It Works</h2>
            <ol className="list-decimal list-inside space-y-1 mb-3 text-xs text-gray-700">
              <li>Subscribe to SmileScore (Essential or Pro tier)</li>
              <li>You automatically become an affiliate with a unique referral code</li>
              <li>Share your referral link with friends, family, or on social media</li>
              <li>Earn commissions when someone subscribes using your link</li>
              <li>Commissions are paid on recurring subscription payments</li>
            </ol>

            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">Commission Tiers</h2>
            <div className="space-y-1 mb-3">
              <Card className="p-2 border-l-4 border-emerald-500">
                <h3 className="font-display font-bold text-sm text-gray-900 mb-0.5">Base Tier: 20%</h3>
                <p className="text-[10px] text-gray-600">0-9 active referrals</p>
              </Card>
              <Card className="p-2 border-l-4 border-teal-500">
                <h3 className="font-display font-bold text-sm text-gray-900 mb-0.5">Tier 1: 25%</h3>
                <p className="text-[10px] text-gray-600">10-49 active referrals</p>
              </Card>
              <Card className="p-2 border-l-4 border-cyan-500">
                <h3 className="font-display font-bold text-sm text-gray-900 mb-0.5">Tier 2: 30%</h3>
                <p className="text-[10px] text-gray-600">50+ active referrals</p>
              </Card>
            </div>

            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">Example Earnings</h2>
            <Card className="p-2.5 mb-3 bg-gradient-to-br from-emerald-50 to-teal-50">
              <p className="text-[10px] sm:text-xs text-gray-700 mb-1">
                If you refer 10 people who subscribe to Essential ($9.99/month) at 20% commission:
              </p>
              <p className="text-lg font-display font-bold text-emerald-600">$19.98/month recurring</p>
              <p className="text-[9px] sm:text-[10px] text-gray-600 mt-1">
                Plus you'll earn more as you reach higher tiers!
              </p>
            </Card>

            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">Payout Schedule</h2>
            <p className="text-[10px] sm:text-xs text-gray-700 mb-3">
              Payouts are processed manually by our team. Once you have earned commissions, you can
              request a payout through your affiliate dashboard. Payouts are typically processed
              within 7-14 business days via PayPal, ACH, or other methods.
            </p>

            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">Requirements</h2>
            <ul className="list-disc list-inside space-y-1 text-[10px] sm:text-xs text-gray-700 mb-3">
              <li>Active SmileScore subscription (Essential or Pro)</li>
              <li>Comply with our terms of service</li>
              <li>No fraudulent or spam referrals</li>
              <li>Referrals must be legitimate users</li>
            </ul>

            <Card className="p-2.5 mb-3 bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-200">
              <h3 className="font-display font-bold text-sm text-gray-900 mb-1">Ready to Start Earning?</h3>
              <p className="text-[10px] sm:text-xs text-gray-700 mb-2">
                Subscribe to SmileScore and you'll automatically get access to your affiliate
                dashboard with your unique referral link and tracking tools.
              </p>
              <Link href="/pricing">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] px-2 py-1">
                  Subscribe Now
                  <ArrowRight className="w-2.5 h-2.5 ml-1" />
                </Button>
              </Link>
            </Card>

            <h2 className="text-sm sm:text-base font-display font-bold text-gray-900 mb-2">Questions?</h2>
            <p className="text-[10px] sm:text-xs text-gray-700">
              If you have questions about the affiliate program, please contact our support team.
            </p>
          </Card>
        </motion.div>
      </div>
    </main>
  );
}

