import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

// Note: Canvas requires Node.js native modules. For Vercel/serverless, consider using a service like Cloudinary or Sharp
// This is a simplified version that returns the data needed for client-side generation

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { analysisId, includeName, includeAvatar } = body;

    // Get analysis data
    const { data: analysis } = await supabase
      .from('analyses')
      .select('*, profile:profiles(name)')
      .eq('id', analysisId)
      .eq('user_id', user.id)
      .single();

    if (!analysis) {
      return NextResponse.json({ error: 'Analysis not found' }, { status: 404 });
    }

    // Get previous analysis for comparison
    const { data: previousAnalysis } = await supabase
      .from('analyses')
      .select('score, created_at')
      .eq('user_id', user.id)
      .lt('created_at', analysis.created_at)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Get affiliate referral code
    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('referral_code')
      .eq('user_id', user.id)
      .single();

    const referralUrl = affiliate
      ? `${process.env.NEXT_PUBLIC_APP_URL}/pricing?ref=${affiliate.referral_code}`
      : `${process.env.NEXT_PUBLIC_APP_URL}/pricing`;

    // Calculate improvement
    const improvement =
      previousAnalysis && previousAnalysis.score
        ? analysis.score - previousAnalysis.score
        : null;
    const daysDiff = previousAnalysis
      ? Math.floor(
          (new Date(analysis.created_at).getTime() -
            new Date(previousAnalysis.created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

    // Return data for client-side image generation
    return NextResponse.json({
      analysis: {
        score: analysis.score,
        name: includeName ? (analysis.profile as any)?.name : null,
        improvement,
        daysDiff,
      },
      referralUrl,
      photoUrl: analysis.photo_url,
    });
  } catch (error: any) {
    console.error('Share card generation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

