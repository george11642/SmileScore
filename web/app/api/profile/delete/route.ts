import { createClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// CORS headers for mobile app requests
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * API route to delete user account
 * Accepts Bearer token authentication (from Supabase session) for mobile apps
 * Falls back to cookie-based authentication for web
 */
export async function POST(request: Request) {
  try {
    // Get Authorization header
    const authHeader = request.headers.get('authorization');
    let user = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Mobile app authentication - verify token
      const token = authHeader.substring(7);
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY! // Use service role to verify user tokens
      );
      
      const { data: { user: tokenUser }, error: tokenError } = await supabase.auth.getUser(token);
      if (tokenError || !tokenUser) {
        return NextResponse.json(
          { error: 'Unauthorized - Invalid token' },
          { status: 401, headers: corsHeaders }
        );
      }
      user = tokenUser;
    } else {
      // Web authentication - get user from session (cookie-based)
      const { createClient: createServerClient } = await import('@/lib/supabase/server');
      const serverSupabase = await createServerClient();
      const { data: { user: sessionUser } } = await serverSupabase.auth.getUser();
      user = sessionUser;
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: corsHeaders }
      );
    }

    const adminSupabase = createAdminClient();
    
    // Delete the user from auth.users
    // This should cascade to profiles and other tables if set up correctly with foreign keys
    const { error } = await adminSupabase.auth.admin.deleteUser(user.id);

    if (error) {
      console.error('Error deleting user:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: true }, { headers: corsHeaders });
  } catch (error: any) {
    console.error('Error in delete account route:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500, headers: corsHeaders }
    );
  }
}

