'use client';

import { motion } from 'framer-motion';
import { Mail, MessageCircle, HelpCircle, ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Navigation } from '@/components/layout/Navigation';
import Link from 'next/link';

export default function SupportPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/20 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 relative overflow-x-hidden">
      {/* Enhanced Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-gradient-to-br from-emerald-300/20 via-teal-300/20 to-cyan-300/20 dark:from-emerald-500/10 dark:via-teal-500/10 dark:to-cyan-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gradient-to-br from-purple-300/20 via-pink-300/20 to-rose-300/20 dark:from-purple-500/10 dark:via-pink-500/10 dark:to-rose-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
      </div>

      {/* Navigation Header */}
      <Navigation />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 sm:pt-10 sm:pb-6 z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-2"
        >
          <h1 className="text-xl sm:text-2xl font-display font-bold text-gray-900 dark:text-gray-100 mb-1">
            Contact Support
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            We're here to help! Get in touch with our support team.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
          {/* Email Support */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.8 }}
          >
            <Card className="p-3 h-full bg-white dark:bg-gray-800 border-2 border-emerald-100 dark:border-emerald-800 hover:border-emerald-300 dark:hover:border-emerald-600 transition-all">
              <div className="flex items-center mb-2">
                <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center mr-2">
                  <Mail className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-base sm:text-lg font-display font-bold text-gray-900 dark:text-gray-100">
                  Email Support
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3">
                Send us an email and we'll get back to you within 24-48 hours.
              </p>
              <a
                href="mailto:support@smilescore.com"
                className="inline-flex items-center text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
              >
                support@smilescore.com
                <ArrowRight className="w-3 h-3 ml-1" />
              </a>
            </Card>
          </motion.div>

          {/* FAQ */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
          >
            <Card className="p-3 h-full bg-white dark:bg-gray-800 border-2 border-teal-100 dark:border-teal-800 hover:border-teal-300 dark:hover:border-teal-600 transition-all">
              <div className="flex items-center mb-2">
                <div className="w-8 h-8 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-lg flex items-center justify-center mr-2">
                  <HelpCircle className="w-4 h-4 text-white" />
                </div>
                <h2 className="text-base sm:text-lg font-display font-bold text-gray-900 dark:text-gray-100">
                  Frequently Asked Questions
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3">
                Check out our FAQ section for quick answers to common questions.
              </p>
              <Link
                href="/#faq"
                className="inline-flex items-center text-sm font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300"
              >
                View FAQ
                <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </Card>
          </motion.div>
        </div>

        {/* Support Information */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8 }}
        >
          <Card className="p-3 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30 border-2 border-emerald-200 dark:border-emerald-700">
            <h2 className="text-base sm:text-lg font-display font-bold text-gray-900 dark:text-gray-100 mb-2">
              Support Response Times
            </h2>
            <div className="space-y-2 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
              <div className="flex items-start">
                <div className="w-2 h-2 bg-emerald-500 rounded-full mt-1.5 mr-2 flex-shrink-0"></div>
                <div>
                  <strong>General Inquiries:</strong> We typically respond within 24-48 hours
                </div>
              </div>
              <div className="flex items-start">
                <div className="w-2 h-2 bg-teal-500 rounded-full mt-1.5 mr-2 flex-shrink-0"></div>
                <div>
                  <strong>Pro Subscribers:</strong> Priority support with faster response times
                </div>
              </div>
              <div className="flex items-start">
                <div className="w-2 h-2 bg-cyan-500 rounded-full mt-1.5 mr-2 flex-shrink-0"></div>
                <div>
                  <strong>Technical Issues:</strong> We aim to resolve technical problems within 48 hours
                </div>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Additional Help */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="mt-4 text-center"
        >
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-2">
            Need help with something else?
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link href="/pricing">
              <Button variant="outline" size="sm">
                View Pricing
              </Button>
            </Link>
            <Link href="/affiliate-program">
              <Button variant="outline" size="sm">
                Affiliate Program
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    </main>
  );
}

