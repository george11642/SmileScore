import Redis from 'ioredis';

// Redis client singleton
let redis: Redis | null = null;

export function getRedisClient(): Redis | null {
  if (redis) return redis;
  
  const redisUrl = process.env.smilescore_REDIS_URL || process.env.REDIS_URL;
  
  if (!redisUrl) {
    console.warn('No Redis URL configured, rate limiting will use in-memory fallback');
    return null;
  }
  
  try {
    redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      connectTimeout: 5000,
      // TLS for Redis Labs
      tls: redisUrl.includes('redislabs.com') ? {} : undefined,
    });
    
    redis.on('error', (err) => {
      console.error('Redis connection error:', err.message);
    });
    
    redis.on('connect', () => {
      console.log('Redis connected successfully');
    });
    
    return redis;
  } catch (error) {
    console.error('Failed to create Redis client:', error);
    return null;
  }
}

// Rate limiting using Redis sliding window
export async function checkRateLimitRedis(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}> {
  const client = getRedisClient();
  
  if (!client) {
    // Fallback: allow request if Redis is unavailable
    return {
      success: true,
      limit: maxRequests,
      remaining: maxRequests - 1,
      reset: Date.now() + windowMs,
    };
  }
  
  const now = Date.now();
  const windowStart = now - windowMs;
  const resetTime = now + windowMs;
  
  try {
    // Use Redis sorted set for sliding window
    // Score = timestamp, Member = unique request ID
    const multi = client.multi();
    
    // Remove old entries outside the window
    multi.zremrangebyscore(key, 0, windowStart);
    
    // Count current requests in window
    multi.zcard(key);
    
    // Add current request
    multi.zadd(key, now, `${now}-${Math.random()}`);
    
    // Set expiry on the key
    multi.pexpire(key, windowMs);
    
    const results = await multi.exec();
    
    if (!results) {
      throw new Error('Redis transaction failed');
    }
    
    // Get count from zcard result (index 1)
    const count = (results[1]?.[1] as number) || 0;
    
    if (count >= maxRequests) {
      // Get the oldest entry to calculate reset time
      const oldest = await client.zrange(key, 0, 0, 'WITHSCORES');
      const oldestTime = oldest.length >= 2 ? parseInt(oldest[1], 10) : now;
      const actualReset = oldestTime + windowMs;
      
      return {
        success: false,
        limit: maxRequests,
        remaining: 0,
        reset: actualReset,
      };
    }
    
    return {
      success: true,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - count - 1),
      reset: resetTime,
    };
  } catch (error) {
    console.error('Redis rate limit error:', error);
    // Fallback: allow request if Redis fails
    return {
      success: true,
      limit: maxRequests,
      remaining: maxRequests - 1,
      reset: resetTime,
    };
  }
}

