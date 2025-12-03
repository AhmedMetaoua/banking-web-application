import { sql } from "@/lib/db"

export function generateOTP(): string {
  // Generate a 6-digit OTP using Math.random (secure enough for OTPs)
  const otp = Math.floor(100000 + Math.random() * 900000)
  return otp.toString()
}

export async function createOTP(
  userId: string,
  tokenType: "email_verification" | "password_reset" | "mfa" | "transfer_confirmation",
  expiresInMinutes = 10,
): Promise<string> {
  const otp = generateOTP()
  const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000)

  // Invalidate any existing OTPs of the same type
  await sql`
    UPDATE otp_tokens 
    SET is_used = true 
    WHERE user_id = ${userId}::uuid 
    AND token_type = ${tokenType} 
    AND is_used = false
  `

  // Create new OTP
  await sql`
    INSERT INTO otp_tokens (user_id, token, token_type, expires_at)
    VALUES (${userId}::uuid, ${otp}, ${tokenType}, ${expiresAt.toISOString()})
  `

  return otp
}

export async function verifyOTP(
  userId: string,
  token: string,
  tokenType: "email_verification" | "password_reset" | "mfa" | "transfer_confirmation",
): Promise<boolean> {
  const result = await sql`
    SELECT id FROM otp_tokens
    WHERE user_id = ${userId}::uuid
    AND token = ${token}
    AND token_type = ${tokenType}
    AND is_used = false
    AND expires_at > NOW()
    LIMIT 1
  `

  if (result.length === 0) {
    return false
  }

  // Mark as used
  await sql`
    UPDATE otp_tokens 
    SET is_used = true 
    WHERE id = ${result[0].id}::uuid
  `

  return true
}
