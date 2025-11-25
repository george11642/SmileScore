import { NextResponse } from 'next/server';

// This endpoint handles mobile checkout cancellation redirects
export async function GET() {
  return new NextResponse(
    `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment Cancelled</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
            background: #f5f5f5;
            color: #333;
            text-align: center;
            padding: 20px;
          }
          .container {
            max-width: 400px;
            background: white;
            padding: 32px;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          h1 { font-size: 28px; margin-bottom: 16px; color: #666; }
          p { font-size: 16px; color: #999; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>Payment Cancelled</h1>
          <p>You can close this window and try again later.</p>
        </div>
        <script>
          // Notify mobile app if opened in webview
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'checkout_cancel' }));
          }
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

