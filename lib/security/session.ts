import { cookies } from "next/headers"
import { sql } from "@/lib/db"
import type { SessionUser } from "@/lib/types/session"

export type { SessionUser }

const SESSION_COOKIE_NAME = "session_token"
const SESSION_DURATION = 24 * 60 * 60 * 1000 // 24 hours

export function generateSessionToken(): string {
  const array = new Uint8Array(32)
  globalThis.crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(token)
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function createSession(userId: string, ipAddress?: string, userAgent?: string): Promise<string> {
  const token = generateSessionToken()
  const tokenHash = await hashToken(token)
  const expiresAt = new Date(Date.now() + SESSION_DURATION)

  await sql`
    INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
    VALUES (${userId}::uuid, ${tokenHash}, ${ipAddress || null}, ${userAgent || null}, ${expiresAt.toISOString()})
  `

  // Set cookie
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: expiresAt,
    path: "/",
  })

  return token
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (!token) {
    return null
  }

  const tokenHash = await hashToken(token)

  const result = await sql`
    SELECT u.id, u.email, u.name, u.is_mfa_enabled, u.is_email_verified
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token_hash = ${tokenHash}
    AND s.expires_at > NOW()
    LIMIT 1
  `

  if (result.length === 0) {
    return null
  }

  const user = result[0]
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isMfaEnabled: user.is_mfa_enabled,
    isEmailVerified: user.is_email_verified,
  }
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (token) {
    const tokenHash = await hashToken(token)
    await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`
  }

  cookieStore.delete(SESSION_COOKIE_NAME)
}

export async function refreshSession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (!token) {
    return
  }

  const tokenHash = await hashToken(token)
  const newExpiresAt = new Date(Date.now() + SESSION_DURATION)

  await sql`
    UPDATE sessions 
    SET expires_at = ${newExpiresAt.toISOString()}
    WHERE token_hash = ${tokenHash}
  `

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: newExpiresAt,
    path: "/",
  })
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSession()
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user
}
