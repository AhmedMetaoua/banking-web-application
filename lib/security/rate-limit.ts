import { sql } from "@/lib/db"

interface RateLimitConfig {
  maxRequests: number
  windowMs: number // in milliseconds
}

const rateLimitConfigs: Record<string, RateLimitConfig> = {
  "/api/auth/login": { maxRequests: 10, windowMs: 15 * 60 * 1000 }, // 10 requests per 15 minutes
  "/api/auth/register": { maxRequests: 5, windowMs: 60 * 60 * 1000 }, // 5 requests per hour
  "/api/auth/otp": { maxRequests: 15, windowMs: 15 * 60 * 1000 }, // 15 requests per 15 minutes
  "/api/auth/otp-verify": { maxRequests: 10, windowMs: 15 * 60 * 1000 }, // Separate limit for OTP verification
  "/api/auth/otp-resend": { maxRequests: 5, windowMs: 15 * 60 * 1000 }, // Separate limit for OTP resend
  "/api/transfer": { maxRequests: 10, windowMs: 60 * 60 * 1000 }, // 10 transfers per hour
  default: { maxRequests: 100, windowMs: 60 * 1000 }, // 100 requests per minute
}

export async function checkRateLimit(
  identifier: string,
  endpoint: string,
): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  const config = rateLimitConfigs[endpoint] || rateLimitConfigs.default
  const windowStart = new Date(Date.now() - config.windowMs)

  // Clean up old entries
  await sql`
    DELETE FROM rate_limits
    WHERE window_start < ${windowStart.toISOString()}
  `

  // Get current count
  const result = await sql`
    SELECT request_count, window_start
    FROM rate_limits
    WHERE identifier = ${identifier}
    AND endpoint = ${endpoint}
    AND window_start > ${windowStart.toISOString()}
    LIMIT 1
  `

  if (result.length === 0) {
    // First request in window
    await sql`
      INSERT INTO rate_limits (identifier, endpoint, request_count, window_start)
      VALUES (${identifier}, ${endpoint}, 1, NOW())
      ON CONFLICT (identifier, endpoint) 
      DO UPDATE SET request_count = 1, window_start = NOW()
    `
    return { allowed: true, remaining: config.maxRequests - 1, resetIn: config.windowMs }
  }

  const currentCount = result[0].request_count
  const windowStartTime = new Date(result[0].window_start).getTime()
  const resetIn = Math.max(0, config.windowMs - (Date.now() - windowStartTime))

  if (currentCount >= config.maxRequests) {
    return { allowed: false, remaining: 0, resetIn }
  }

  // Increment count
  await sql`
    UPDATE rate_limits
    SET request_count = request_count + 1
    WHERE identifier = ${identifier}
    AND endpoint = ${endpoint}
  `

  return { allowed: true, remaining: config.maxRequests - currentCount - 1, resetIn }
}
