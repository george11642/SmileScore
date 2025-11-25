'use client';

import Link from 'next/link';
import { Twitter, Instagram, AlertTriangle } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gradient-to-br from-gray-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 mt-2" role="contentinfo">
      <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-2">
        <div className="grid md:grid-cols-4 gap-2 mb-1.5">
          {/* Brand Section */}
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center space-x-1 mb-1.5 group">
              <span className="text-sm" aria-hidden="true">😊</span>
              <span className="text-sm font-bold bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent group-hover:scale-105 transition-transform">
                SmileScore
              </span>
            </Link>
            <p className="text-gray-600 dark:text-gray-400 text-xs mb-1.5 max-w-md leading-relaxed">
              Improve your oral hygiene with AI-powered guidance. Track your progress, follow custom routines, and achieve your best smile yet.
            </p>
            <div className="flex items-center space-x-1.5">
              <a
                href="https://twitter.com/smilescore"
                target="_blank"
                rel="noopener noreferrer"
                className="w-5 h-5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-300 dark:hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-all duration-200 shadow-sm hover:shadow-md"
                aria-label="Follow us on Twitter"
              >
                <Twitter className="w-2.5 h-2.5" aria-hidden="true" />
                <span className="sr-only">Twitter</span>
              </a>
              <a
                href="https://instagram.com/smilescore"
                target="_blank"
                rel="noopener noreferrer"
                className="w-5 h-5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-300 dark:hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-all duration-200 shadow-sm hover:shadow-md"
                aria-label="Follow us on Instagram"
              >
                <Instagram className="w-2.5 h-2.5" aria-hidden="true" />
                <span className="sr-only">Instagram</span>
              </a>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1 text-xs uppercase tracking-wider">
              Product
            </h3>
            <ul className="space-y-1">
              <li>
                <Link
                  href="/#features"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Pricing
                </Link>
              </li>
              <li>
                <Link
                  href="/#about"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Subscribe
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal Links */}
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1 text-xs uppercase tracking-wider">
              Legal
            </h3>
            <ul className="space-y-1">
              <li>
                <Link
                  href="/privacy"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/support"
                  className="text-gray-600 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-xs inline-block hover:translate-x-1 transition-transform"
                >
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-1.5">
          <div className="flex flex-col md:flex-row justify-between items-center gap-1.5">
            <p className="text-xs text-gray-600 dark:text-gray-400">
              &copy; {currentYear} <span className="font-semibold bg-gradient-to-r from-teal-600 to-cyan-600 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent">SmileScore</span>. All rights reserved.
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-500 text-center md:text-right max-w-md">
              <em>
                <strong>⚠️ Disclaimer:</strong> SmileScore is for guidance purposes only. Not a replacement for professional dental care.
              </em>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

