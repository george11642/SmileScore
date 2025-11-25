import { stripe } from '@/lib/stripe/client';
import { NextResponse } from 'next/server';

// This endpoint handles mobile checkout success redirects
// It verifies the session and returns a simple success page
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'Missing session_id' }, { status: 400 });
  }

  try {
    // Verify the session
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      // Return a simple HTML page that can be displayed in mobile webview
      // The mobile app will detect success and close the webview
      return new NextResponse(
        `
        <!DOCTYPE html>
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Payment Successful</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                margin: 0;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                text-align: center;
                padding: 20px;
              }
              .container {
                max-width: 400px;
              }
              h1 { font-size: 32px; margin-bottom: 16px; }
              p { font-size: 18px; opacity: 0.9; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>✓ Payment Successful!</h1>
              <p>Your subscription is now active. You can close this window.</p>
            </div>
            <script>
              // Notify mobile app if opened in webview
              if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'checkout_success', sessionId: '${sessionId}' }));
              }
              // Also try to close after a delay
              setTimeout(() => {
                if (window.ReactNativeWebView) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'close' }));
                }
              }, 2000);
            </script>
          </body>
        </html>
      `,
        {
          headers: {
            'Content-Type': 'text/html',
          },
        }
      );
    }

    return NextResponse.json({ error: 'Payment not completed' }, { status: 400 });
  } catch (error: any) {
    console.error('Checkout success error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

