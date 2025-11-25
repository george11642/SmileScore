import { stripe } from '@/lib/stripe/client';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'Missing session_id' }, { status: 400 });
  }

  try {
    // Verify the session
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid' && session.status === 'complete') {
      return NextResponse.json({ verified: true, session });
    }

    return NextResponse.json(
      { verified: false, error: 'Payment not completed' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('Session verification error:', error);
    return NextResponse.json(
      { verified: false, error: error.message || 'Failed to verify session' },
      { status: 500 }
    );
  }
}

