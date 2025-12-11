'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type Status = 'processing' | 'error';

export default function AppAuthConfirmPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState<Status>('processing');
  const [message, setMessage] = useState('Opening SmileScore…');

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');
    const next = searchParams.get('next') || '/app';
    const fallback = searchParams.get('fallback') || '/app';

    // If we don't have tokens, fall back immediately.
    if (!accessToken || !refreshToken) {
      setStatus('error');
      setMessage('Missing sign-in tokens. Redirecting…');
      router.replace(fallback);
      return;
    }

    const completeSignIn = async () => {
      try {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          setStatus('error');
          setMessage('Could not complete sign-in. Redirecting…');
          router.replace(fallback);
          return;
        }

        setMessage('Almost there…');
        router.replace(next);
      } catch (err) {
        console.error('Error setting session from email confirmation:', err);
        setStatus('error');
        setMessage('Could not complete sign-in. Redirecting…');
        router.replace(fallback);
      }
    };

    completeSignIn();
  }, [router, searchParams, supabase]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 px-4">
      <div className="bg-white shadow-xl rounded-lg p-6 w-full max-w-sm text-center space-y-2">
        <p className="text-lg font-semibold text-gray-900">SmileScore</p>
        <p className="text-sm text-gray-600">{message}</p>
        {status === 'processing' && (
          <div className="flex items-center justify-center mt-2">
            <div className="h-10 w-10 border-4 border-purple-200 border-t-purple-500 rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}
