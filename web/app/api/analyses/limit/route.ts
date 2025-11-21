import { createClient } from '@/lib/supabase/server';
import { checkAnalysisLimit } from '@/lib/analysis/limits';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const limitInfo = await checkAnalysisLimit(user.id);

    return NextResponse.json(limitInfo);
  } catch (error: any) {
    console.error('Limit check error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to check limit' },
      { status: 500 }
    );
  }
}

