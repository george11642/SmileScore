import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Rate limit configuration
interface RateLimitConfig {
  max: number;
  windowMs: number;
}

const RATE_LIMITS: Record<string, RateLimitConfig> = {
  '/api/analyses/create': { max: 10, windowMs: 60000 },  // 10 per minute (OpenAI cost protection)
  '/api/auth': { max: 5, windowMs: 60000 },              // 5 per minute (brute force protection)
  '/api/stripe': { max: 20, windowMs: 60000 },           // 20 per minute
  'default': { max: 100, windowMs: 60000 },              // 100 per minute for other endpoints
};

// In-memory fallback store
const memoryStore = new Map<string, { count: number; resetTime: number }>();

// Clean up old entries periodically
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of memoryStore.entries()) {
      if (now > record.resetTime) {
        memoryStore.delete(key);
      }
    }
  }, 60000);
}

function checkRateLimitMemory(key: string, config: RateLimitConfig): {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
} {
  const now = Date.now();
  const record = memoryStore.get(key);
  
  if (!record || now > record.resetTime) {
    memoryStore.set(key, { count: 1, resetTime: now + config.windowMs });
    return {
      success: true,
      limit: config.max,
      remaining: config.max - 1,
      reset: now + config.windowMs,
    };
  }
  
  if (record.count >= config.max) {
    return {
      success: false,
      limit: config.max,
      remaining: 0,
      reset: record.resetTime,
    };
  }
  
  record.count++;
  return {
    success: true,
    limit: config.max,
    remaining: config.max - record.count,
    reset: record.resetTime,
  };
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  
  // Skip rate limiting for webhook endpoints (they have their own auth)
  if (path.startsWith('/api/webhooks/')) {
    return NextResponse.next();
  }
  
  // Determine rate limit config for this path
  let config = RATE_LIMITS.default;
  for (const [pattern, limitConfig] of Object.entries(RATE_LIMITS)) {
    if (pattern !== 'default' && path.startsWith(pattern)) {
      config = limitConfig;
      break;
    }
  }
  
  // Get client identifier (IP address)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 
             request.headers.get('x-real-ip') ?? 
             'unknown';
  
  const key = `ratelimit:${ip}:${path}`;
  
  // Check rate limit using Redis via API route, fallback to memory
  let result: { success: boolean; limit: number; remaining: number; reset: number };
  
  try {
    // Call internal API route for Redis-based rate limiting
    const baseUrl = request.nextUrl.origin;
    const response = await fetch(`${baseUrl}/api/internal/rate-limit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, max: config.max, windowMs: config.windowMs }),
    });
    
    if (response.ok) {
      result = await response.json();
    } else {
      // Fallback to memory if API fails
      result = checkRateLimitMemory(key, config);
    }
  } catch {
    // Fallback to memory if fetch fails
    result = checkRateLimitMemory(key, config);
  }
  
  const { success, limit, remaining, reset } = result;
  
  if (!success) {
    const retryAfter = Math.ceil((reset - Date.now()) / 1000);
    return NextResponse.json(
      { 
        error: 'Too many requests',
        message: `Rate limit exceeded. Please try again in ${retryAfter} seconds.`,
        retryAfter 
      },
      { 
        status: 429,
        headers: { 
          'Retry-After': String(Math.max(1, retryAfter)),
          'X-RateLimit-Limit': String(limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(reset),
        } 
      }
    );
  }
  
  const response = NextResponse.next();
  response.headers.set('X-RateLimit-Limit', String(limit));
  response.headers.set('X-RateLimit-Remaining', String(remaining));
  response.headers.set('X-RateLimit-Reset', String(reset));
  
  return response;
}

export const config = {
  matcher: '/api/:path*',
};
