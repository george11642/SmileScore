'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { TrendingUp, ArrowRight, CheckCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/context';

export function AffiliateProgramSection() {
  const { user } = useAuth();
  return (
    <section className="py-2 px-3 bg-gradient-to-br from-gray-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-lg sm:text-xl font-bold mb-2 text-center bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
          SmileScore Affiliate Program
        </h2>
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3 text-center max-w-2xl mx-auto">
          Earn commissions by referring users to SmileScore. Choose your commission structure and start earning today.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mb-3">
          {/* Tiered Commission */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg p-2 shadow-md hover:shadow-xl transition-all duration-300 border border-teal-100 dark:border-gray-700 hover:border-teal-300 dark:hover:border-teal-600 hover:-translate-y-1">
            <div className="flex items-center mb-2">
              <div className="w-8 h-8 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center mr-2 shadow-lg">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Tiered Commission
              </h3>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
              Start at 20% and increase your commission rate as you grow your referrals.
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between p-2 bg-teal-50 dark:bg-teal-900/30 rounded-lg">
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">Tier 1</div>
                  <div className="text-[10px] text-gray-600 dark:text-gray-400">Starting rate</div>
                </div>
                <div className="text-lg font-display font-bold text-teal-600 dark:text-teal-400">20%</div>
              </div>
              <div className="flex items-center justify-between p-2 bg-cyan-50 dark:bg-cyan-900/30 rounded-lg">
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">Tier 2</div>
                  <div className="text-[10px] text-gray-600 dark:text-gray-400">At 10 active referrals</div>
                </div>
                <div className="text-lg font-display font-bold text-cyan-600 dark:text-cyan-400">25%</div>
              </div>
              <div className="flex items-center justify-between p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">Tier 3</div>
                  <div className="text-[10px] text-gray-600 dark:text-gray-400">At 50 active referrals</div>
                </div>
                <div className="text-lg font-display font-bold text-blue-600 dark:text-blue-400">30%</div>
              </div>
            </div>
          </div>

          {/* How It Works */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg p-2 shadow-md hover:shadow-xl transition-all duration-300 border border-teal-100 dark:border-gray-700 hover:border-teal-300 dark:hover:border-teal-600 hover:-translate-y-1">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">
              How It Works
            </h3>
            <div className="space-y-2">
              {[
                { step: "1", title: "Subscribe to SmileScore", desc: "Any active subscriber automatically becomes an affiliate" },
                { step: "2", title: "Get Your Referral Link", desc: "Access your unique referral code and link from your dashboard" },
                { step: "3", title: "Share with Others", desc: "Share your link with friends, family, or on social media" },
                { step: "4", title: "Earn Commissions", desc: "Get paid when users subscribe through your link" }
              ].map((item, index) => (
                <div key={index} className="flex items-start gap-2">
                  <div className="w-6 h-6 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
                    <span className="text-[10px] font-display font-bold text-white">{item.step}</span>
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-gray-900 dark:text-gray-100 mb-0.5">{item.title}</div>
                    <div className="text-[10px] text-gray-600 dark:text-gray-400">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Commission Examples */}
        <div className="mb-3">
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2 text-center">
            Commission Examples
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg p-2 shadow-md border border-teal-100 dark:border-gray-700">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-0.5">Essential Plan</div>
              <div className="text-[10px] text-gray-600 dark:text-gray-400 mb-2">$9.99/mo</div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-600 dark:text-gray-400">20% =</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400">$2.00</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-600 dark:text-gray-400">30% =</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400">$3.00</span>
                </div>
              </div>
            </div>
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg p-2 shadow-md border border-teal-100 dark:border-gray-700">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-0.5">Pro Plan</div>
              <div className="text-[10px] text-gray-600 dark:text-gray-400 mb-2">$19.99/mo</div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-600 dark:text-gray-400">20% =</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400">$4.00</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-600 dark:text-gray-400">30% =</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400">$6.00</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FTC Disclosure */}
        <div className="mb-3">
          <div className="bg-amber-50 dark:bg-amber-900/30 border-2 border-amber-200 dark:border-amber-800 rounded-lg p-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1.5">
              FTC Disclosure
            </h3>
            <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed mb-1.5">
              SmileScore operates a tiered affiliate program. Affiliates may earn commissions for successful referrals. This program is designed to reward creators who help grow our community.
            </p>
            <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
              <strong>Important:</strong> This is not a get-rich-quick scheme. Commissions are based on actual paid subscriptions and are subject to our terms of service. Always disclose your affiliate relationship when promoting SmileScore to others.
            </p>
          </div>
        </div>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <Link href="/affiliate-program">
            <Button className="w-full sm:w-auto text-xs px-3 py-1.5">
              Learn More
              <ArrowRight className="w-3 h-3 ml-1.5" />
            </Button>
          </Link>
          {user ? (
            <Link href="/dashboard/affiliate">
              <Button variant="outline" className="w-full sm:w-auto text-xs px-3 py-1.5">
                Access Dashboard
              </Button>
            </Link>
          ) : (
            <Link href="/pricing">
              <Button variant="outline" className="w-full sm:w-auto text-xs px-3 py-1.5">
                Get Started
              </Button>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

