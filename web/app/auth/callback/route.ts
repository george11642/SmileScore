import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

const DEFAULT_FALLBACK = '/app';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next');
  const fallback = requestUrl.searchParams.get('fallback') || DEFAULT_FALLBACK;

  // If we somehow get here without a code, send the user to a safe fallback.
  if (!code) {
    return NextResponse.redirect(new URL(fallback, requestUrl.origin));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  // On failure, fall back to marketing-safe destination.
  if (error || !data?.session) {
    return NextResponse.redirect(new URL(fallback, requestUrl.origin));
  }

  const { access_token, refresh_token } = data.session;
  const appLink = new URL('/app-auth/confirm', requestUrl.origin);

  // Pass session tokens to the native app (or web fallback) to complete sign-in.
  appLink.searchParams.set('access_token', access_token);
  appLink.searchParams.set('refresh_token', refresh_token);

  if (next) {
    appLink.searchParams.set('next', next);
  }
  appLink.searchParams.set('fallback', fallback);

  return NextResponse.redirect(appLink);
}

