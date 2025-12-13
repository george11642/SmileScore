import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const error = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');
  const platform = requestUrl.searchParams.get('platform');
  const next = requestUrl.searchParams.get('next') || '/app';

  // Check if this is a mobile OAuth callback
  const isMobile = platform === 'mobile';

  // Handle OAuth errors
  if (error) {
    console.error('[Auth Callback] OAuth error:', error, errorDescription);
    
    if (isMobile) {
      // For mobile, redirect to deep link with error
      const deepLink = `smilescore://auth/callback?error=${encodeURIComponent(error)}&error_description=${encodeURIComponent(errorDescription || error)}`;
      return NextResponse.redirect(deepLink);
    }
    
    // For web, redirect to login with error message
    const loginUrl = new URL('/login', requestUrl.origin);
    loginUrl.searchParams.set('error', errorDescription || error);
    return NextResponse.redirect(loginUrl);
  }

  // Check for tokens in URL hash (Supabase sometimes includes them directly)
  const hash = requestUrl.hash.substring(1); // Remove #
  if (hash && isMobile) {
    // If we have tokens in hash and it's mobile, pass them through to deep link
    const deepLink = `smilescore://auth/callback#${hash}`;
    return NextResponse.redirect(deepLink);
  }

  // Exchange code for session
  if (code) {
    try {
      const supabase = await createClient();
      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      
      if (exchangeError) {
        console.error('[Auth Callback] Failed to exchange code:', exchangeError);
        
        if (isMobile) {
          // For mobile, redirect to deep link with error
          const deepLink = `smilescore://auth/callback?error=${encodeURIComponent('Failed to complete authentication')}`;
          return NextResponse.redirect(deepLink);
        }
        
        const loginUrl = new URL('/login', requestUrl.origin);
        loginUrl.searchParams.set('error', 'Failed to complete authentication');
        return NextResponse.redirect(loginUrl);
      }

      // If mobile platform, redirect to deep link with tokens
      if (isMobile && data?.session) {
        const accessToken = data.session.access_token;
        const refreshToken = data.session.refresh_token;
        const deepLink = `smilescore://auth/callback#access_token=${encodeURIComponent(accessToken)}&refresh_token=${encodeURIComponent(refreshToken)}&type=recovery`;
        return NextResponse.redirect(deepLink);
      }
    } catch (err) {
      console.error('[Auth Callback] Exception during code exchange:', err);
      
      if (isMobile) {
        // For mobile, redirect to deep link with error
        const deepLink = `smilescore://auth/callback?error=${encodeURIComponent('An error occurred during authentication')}`;
        return NextResponse.redirect(deepLink);
      }
      
      const loginUrl = new URL('/login', requestUrl.origin);
      loginUrl.searchParams.set('error', 'An error occurred during authentication');
      return NextResponse.redirect(loginUrl);
    }
  }

  // For web platform, redirect to app
  return NextResponse.redirect(new URL(next, requestUrl.origin));
}

