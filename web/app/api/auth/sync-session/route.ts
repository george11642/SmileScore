import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * API route to sync session from mobile app to web app
 * 
 * Usage: POST /api/auth/sync-session with body: { access_token, refresh_token }
 * 
 * This allows mobile app users to transfer their session to the web app
 * by passing their tokens.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { access_token, refresh_token } = body;

    if (!access_token || !refresh_token) {
      return NextResponse.json(
        { error: 'Missing access_token or refresh_token' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    
    // Set the session using the tokens from mobile
    const { data, error } = await supabase.auth.setSession({
      access_token,
      refresh_token,
    });

    if (error) {
      console.error('Error setting session:', error);
      return NextResponse.json(
        { error: 'Failed to sync session', details: error.message },
        { status: 400 }
      );
    }

    if (!data.session) {
      return NextResponse.json(
        { error: 'Invalid session tokens' },
        { status: 400 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      user: data.user 
    });
  } catch (error: any) {
    console.error('Session sync error:', error);
    return NextResponse.json(
      { error: 'Failed to sync session', details: error.message },
      { status: 500 }
    );
  }
}

