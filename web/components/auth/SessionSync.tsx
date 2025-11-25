'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Component to sync session from mobile app to web app
 * 
 * When the web app is opened with access_token and refresh_token in URL params,
 * this component will sync the session and redirect to the dashboard.
 */
function SessionSyncContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');

    if (accessToken && refreshToken) {
      // Sync the session
      supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      }).then(({ data, error }) => {
        if (error) {
          console.error('Failed to sync session:', error);
          // Remove tokens from URL and redirect to login
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.delete('access_token');
          newUrl.searchParams.delete('refresh_token');
          router.replace(newUrl.pathname);
        } else if (data.session) {
          // Session synced successfully, redirect to dashboard
          const redirectUrl = searchParams.get('redirect') || '/dashboard';
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.delete('access_token');
          newUrl.searchParams.delete('refresh_token');
          newUrl.searchParams.delete('redirect');
          router.replace(redirectUrl);
        }
      });
    }
  }, [searchParams, router, supabase]);

  return null; // This component doesn't render anything
}

export function SessionSync() {
  return (
    <Suspense fallback={null}>
      <SessionSyncContent />
    </Suspense>
  );
}

