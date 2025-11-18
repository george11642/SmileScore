'use client';

import { useAuth } from '@/lib/auth/context';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

type Profile = {
  name: string | null;
  onboarding_completed: boolean;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      supabase
        .from('profiles')
        .select('name, onboarding_completed')
        .eq('id', user.id)
        .single()
        .then(({ data, error }) => {
          if (data) {
            setProfile(data);
            if (!data.onboarding_completed) {
              window.location.href = '/onboarding';
            }
          }
          setLoading(false);
        });
    }
  }, [user, supabase]);

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome{profile?.name ? `, ${profile.name}` : ''}!
            </h1>
            <p className="mt-2 text-gray-600">
              Get started by taking a photo of your teeth for AI analysis.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Link
                href="/dashboard/analysis"
                className="block p-6 bg-white rounded-lg shadow hover:shadow-lg transition"
              >
                <h3 className="text-lg font-semibold">New Analysis</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Take a photo and get your oral hygiene score
                </p>
              </Link>

              <Link
                href="/dashboard/routines"
                className="block p-6 bg-white rounded-lg shadow hover:shadow-lg transition"
              >
                <h3 className="text-lg font-semibold">Routines</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Manage your daily oral hygiene routines
                </p>
              </Link>

              <Link
                href="/dashboard/subscription"
                className="block p-6 bg-white rounded-lg shadow hover:shadow-lg transition"
              >
                <h3 className="text-lg font-semibold">Subscription</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Manage your subscription plan
                </p>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

