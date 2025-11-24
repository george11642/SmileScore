'use client';

import { useState } from 'react';
import { AdminProtectedRoute } from '@/components/auth/AdminProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import Link from 'next/link';

export default function AdminSubscriptionsPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [makeAffiliate, setMakeAffiliate] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleGrantSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !user) return;

    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch('/api/admin/grant-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          makeAffiliate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to grant subscription');
      }

      setMessage({
        type: 'success',
        text: `Success! Subscription granted${makeAffiliate ? ' and affiliate created' : ''} for ${email}`,
      });
      setEmail('');
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.message || 'Failed to grant subscription',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-2 px-3 sm:px-4">
        <div className="max-w-xl mx-auto">
          <div className="mb-2">
            <Link href="/admin" className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 mb-0.5 inline-block">
              ← Back
            </Link>
            <h1 className="text-base font-bold text-gray-900 dark:text-gray-100">Grant Free Subscription</h1>
            <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
              Grant a free lifetime subscription and optionally make the user an affiliate
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-3 border border-gray-200 dark:border-gray-700">
            <form onSubmit={handleGrantSubscription} className="space-y-2">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                  User Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
                  placeholder="user@example.com"
                  required
                />
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  The user must have an account with this email address
                </p>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="makeAffiliate"
                  checked={makeAffiliate}
                  onChange={(e) => setMakeAffiliate(e.target.checked)}
                  className="w-3 h-3 text-blue-600 dark:text-blue-400 bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500 dark:focus:ring-blue-400"
                />
                <label htmlFor="makeAffiliate" className="ml-1.5 text-xs text-gray-700 dark:text-gray-300">
                  Also make this user an affiliate
                </label>
              </div>

              {message && (
                <div
                  className={`p-1.5 rounded-md text-xs ${
                    message.type === 'success'
                      ? 'bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200'
                      : 'bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                  }`}
                >
                  {message.text}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="w-full px-2 py-1 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-colors"
              >
                {loading ? 'Processing...' : 'Grant Subscription'}
              </button>
            </form>

            <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-md">
              <h3 className="text-xs font-semibold text-blue-900 dark:text-blue-200 mb-1">What this does:</h3>
              <ul className="text-xs text-blue-800 dark:text-blue-300 space-y-0 list-disc list-inside">
                <li>Grants a free lifetime subscription (Pro tier)</li>
                <li>Sets subscription status to active</li>
                {makeAffiliate && (
                  <li>Creates an affiliate account with a referral code</li>
                )}
                <li>User can immediately access all premium features</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}

