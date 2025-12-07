import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Apple Receipt Validation Endpoint
 * 
 * Validates App Store receipts according to Apple's requirements:
 * 1. Try production environment first
 * 2. If error 21007 (sandbox receipt sent to production), retry with sandbox
 * 3. Returns clear JSON response indicating subscription status
 * 
 * This endpoint can be called by the mobile app to validate receipts directly,
 * or used as a fallback if RevenueCat validation fails.
 */

const APPLE_PRODUCTION_URL = 'https://buy.itunes.apple.com/verifyReceipt';
const APPLE_SANDBOX_URL = 'https://sandbox.itunes.apple.com/verifyReceipt';

interface AppleReceiptValidationResponse {
  status: number;
  receipt?: any;
  latest_receipt_info?: any[];
  pending_renewal_info?: any[];
  environment?: string;
}

interface ValidationResult {
  valid: boolean;
  active: boolean;
  expired: boolean;
  status: 'active' | 'expired' | 'invalid' | 'pending';
  message: string;
  receipt?: any;
  environment?: string;
  expirationDate?: string;
  productId?: string;
}

async function validateReceiptWithApple(
  receiptData: string,
  password?: string,
  useSandbox: boolean = false
): Promise<AppleReceiptValidationResponse> {
  const url = useSandbox ? APPLE_SANDBOX_URL : APPLE_PRODUCTION_URL;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      'receipt-data': receiptData,
      password: password || process.env.APPLE_SHARED_SECRET,
      'exclude-old-transactions': false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Apple API request failed: ${response.status} ${response.statusText}`);
  }

  return await response.json();
}

function parseReceiptStatus(
  appleResponse: AppleReceiptValidationResponse
): ValidationResult {
  const status = appleResponse.status;
  
  // Status 0 = valid receipt
  if (status === 0) {
    // Check for active subscriptions
    const latestReceiptInfo = appleResponse.latest_receipt_info || [];
    const inAppPurchases = latestReceiptInfo.filter(
      (purchase: any) => purchase.expires_date_ms || purchase.expires_date
    );

    if (inAppPurchases.length === 0) {
      return {
        valid: true,
        active: false,
        expired: false,
        status: 'invalid',
        message: 'No subscription found in receipt',
        receipt: appleResponse.receipt,
        environment: appleResponse.environment,
      };
    }

    // Find the most recent subscription
    const latestPurchase = inAppPurchases.sort((a: any, b: any) => {
      const aExpires = a.expires_date_ms || a.expires_date || 0;
      const bExpires = b.expires_date_ms || b.expires_date || 0;
      return bExpires - aExpires;
    })[0];

    const expiresDateMs = latestPurchase.expires_date_ms || latestPurchase.expires_date;
    const expirationDate = expiresDateMs
      ? new Date(parseInt(expiresDateMs.toString())).toISOString()
      : undefined;
    
    const now = Date.now();
    const isActive = expiresDateMs && parseInt(expiresDateMs.toString()) > now;

    return {
      valid: true,
      active: isActive,
      expired: !isActive && expiresDateMs !== undefined,
      status: isActive ? 'active' : 'expired',
      message: isActive
        ? 'Subscription is active'
        : 'Subscription has expired',
      receipt: appleResponse.receipt,
      environment: appleResponse.environment,
      expirationDate,
      productId: latestPurchase.product_id,
    };
  }

  // Error 21007 = receipt is from sandbox but sent to production
  if (status === 21007) {
    return {
      valid: false,
      active: false,
      expired: false,
      status: 'invalid',
      message: 'Receipt is from sandbox environment',
      receipt: appleResponse.receipt,
    };
  }

  // Error 21008 = receipt is from production but sent to sandbox
  if (status === 21008) {
    return {
      valid: false,
      active: false,
      expired: false,
      status: 'invalid',
      message: 'Receipt is from production environment',
      receipt: appleResponse.receipt,
    };
  }

  // Other error codes
  const errorMessages: Record<number, string> = {
    21000: 'The App Store could not read the receipt data',
    21002: 'The receipt data was malformed',
    21003: 'The receipt could not be authenticated',
    21004: 'The shared secret does not match',
    21005: 'The receipt server is not currently available',
    21006: 'This receipt is valid but the subscription has expired',
    21010: 'This receipt could not be authorized',
  };

  return {
    valid: false,
    active: false,
    expired: status === 21006,
    status: status === 21006 ? 'expired' : 'invalid',
    message: errorMessages[status] || `Receipt validation failed with status ${status}`,
    receipt: appleResponse.receipt,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { receiptData, password } = body;

    if (!receiptData) {
      return NextResponse.json(
        { error: 'Missing receiptData in request body' },
        { status: 400 }
      );
    }

    // Step 1: Try production environment first (Apple requirement)
    let appleResponse: AppleReceiptValidationResponse;
    let useSandbox = false;

    try {
      appleResponse = await validateReceiptWithApple(receiptData, password, false);
    } catch (error: any) {
      console.error('[Receipt Validation] Production validation error:', error);
      return NextResponse.json(
        {
          error: 'Failed to validate receipt with Apple',
          message: error.message,
          status: 'error',
        },
        { status: 500 }
      );
    }

    // Step 2: If error 21007, retry with sandbox (Apple requirement)
    if (appleResponse.status === 21007) {
      console.log('[Receipt Validation] Production returned 21007, retrying with sandbox...');
      try {
        appleResponse = await validateReceiptWithApple(receiptData, password, true);
        useSandbox = true;
      } catch (error: any) {
        console.error('[Receipt Validation] Sandbox validation error:', error);
        return NextResponse.json(
          {
            error: 'Failed to validate receipt with Apple sandbox',
            message: error.message,
            status: 'error',
          },
          { status: 500 }
        );
      }
    }

    // Step 3: Parse the response
    const result = parseReceiptStatus(appleResponse);

    // Log validation result for debugging
    console.log('[Receipt Validation] Result:', {
      valid: result.valid,
      active: result.active,
      status: result.status,
      environment: result.environment || (useSandbox ? 'sandbox' : 'production'),
      productId: result.productId,
    });

    // Return clear JSON response
    return NextResponse.json({
      valid: result.valid,
      active: result.active,
      expired: result.expired,
      status: result.status,
      message: result.message,
      expirationDate: result.expirationDate,
      productId: result.productId,
      environment: result.environment || (useSandbox ? 'sandbox' : 'production'),
    });
  } catch (error: any) {
    console.error('[Receipt Validation] Unexpected error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error.message,
        status: 'error',
      },
      { status: 500 }
    );
  }
}

