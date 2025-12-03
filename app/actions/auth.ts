"use server"

import { headers } from "next/headers"
import { sql } from "@/lib/db"
import { hashPassword, verifyPassword } from "@/lib/security/password"
import { createOTP, verifyOTP as verifyOTPToken } from "@/lib/security/otp"
import { createSession, deleteSession, getSession } from "@/lib/security/session"
import { createAuditLog } from "@/lib/security/audit"
import { checkRateLimit } from "@/lib/security/rate-limit"
import { sendEmail, getOTPEmailTemplate } from "@/lib/email"
import { generateAccountNumber } from "@/lib/utils/format"
import { registerSchema, loginSchema, type RegisterInput, type LoginInput } from "@/lib/validations/auth"

async function getClientInfo() {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0] || "unknown"
  const userAgent = headersList.get("user-agent") || "unknown"
  return { ip, userAgent }
}

export async function registerUser(input: RegisterInput) {
  try {
    // Validate input
    const validated = registerSchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { name, email, password } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/register")
    if (!rateLimit.allowed) {
      return { error: "Too many registration attempts. Please try again later." }
    }

    // Check if email already exists
    const existingUser = await sql`
      SELECT id FROM users WHERE email = ${email.toLowerCase()}
    `
    if (existingUser.length > 0) {
      return { error: "An account with this email already exists" }
    }

    // Hash password with Argon2
    const passwordHash = await hashPassword(password)

    // Create user
    const result = await sql`
      INSERT INTO users (email, password_hash, name)
      VALUES (${email.toLowerCase()}, ${passwordHash}, ${name})
      RETURNING id
    `
    const userId = result[0].id

    // Create default checking account
    const accountNumber = generateAccountNumber()
    await sql`
      INSERT INTO accounts (user_id, account_number, account_type, balance, currency)
      VALUES (${userId}::uuid, ${accountNumber}, 'checking', 1000.00, 'EUR')
    `

    // Generate and send email verification OTP
    const otp = await createOTP(userId, "email_verification")
    await sendEmail({
      to: email,
      subject: "Verify your SecureBank account",
      html: getOTPEmailTemplate(otp, "email verification"),
    })

    // Create audit log
    await createAuditLog({
      userId,
      action: "register",
      ipAddress: ip,
      userAgent,
      details: { email },
    })

    return { success: true, userId }
  } catch (error) {
    console.error("Registration error:", error)
    return { error: "Failed to create account. Please try again." }
  }
}

export async function login(input: LoginInput) {
  try {
    // Validate input
    const validated = loginSchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { email, password } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/login")
    if (!rateLimit.allowed) {
      return { error: "Too many login attempts. Please try again later." }
    }

    // Find user
    const users = await sql`
      SELECT id, email, password_hash, name, is_mfa_enabled, is_email_verified, 
             failed_login_attempts, locked_until
      FROM users 
      WHERE email = ${email.toLowerCase()}
    `

    if (users.length === 0) {
      await createAuditLog({
        action: "login_failed",
        ipAddress: ip,
        userAgent,
        details: { email, reason: "User not found" },
      })
      return { error: "Invalid email or password" }
    }

    const user = users[0]

    // Check if account is locked
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return { error: "Account is temporarily locked. Please try again later." }
    }

    // Verify password
    const isValidPassword = await verifyPassword(user.password_hash, password)
    if (!isValidPassword) {
      // Increment failed attempts
      const newAttempts = (user.failed_login_attempts || 0) + 1
      const lockUntil =
        newAttempts >= 5
          ? new Date(Date.now() + 15 * 60 * 1000) // Lock for 15 minutes after 5 failed attempts
          : null

      await sql`
        UPDATE users 
        SET failed_login_attempts = ${newAttempts},
            locked_until = ${lockUntil?.toISOString() || null}
        WHERE id = ${user.id}::uuid
      `

      await createAuditLog({
        userId: user.id,
        action: "login_failed",
        ipAddress: ip,
        userAgent,
        details: { reason: "Invalid password", attempts: newAttempts },
      })

      return { error: "Invalid email or password" }
    }

    // Reset failed attempts on successful password verification
    await sql`
      UPDATE users 
      SET failed_login_attempts = 0, locked_until = NULL
      WHERE id = ${user.id}::uuid
    `

    // Check if MFA is enabled
    if (user.is_mfa_enabled) {
      // Generate MFA OTP
      const otp = await createOTP(user.id, "mfa")
      await sendEmail({
        to: user.email,
        subject: "Your SecureBank verification code",
        html: getOTPEmailTemplate(otp, "login verification"),
      })
      return { requiresMfa: true, userId: user.id }
    }

    // Check if email is verified
    if (!user.is_email_verified) {
      // Resend verification OTP
      const otp = await createOTP(user.id, "email_verification")
      await sendEmail({
        to: user.email,
        subject: "Verify your SecureBank account",
        html: getOTPEmailTemplate(otp, "email verification"),
      })
      return { error: "Please verify your email first", userId: user.id, requiresEmailVerification: true }
    }

    // Create session
    await createSession(user.id, ip, userAgent)

    await createAuditLog({
      userId: user.id,
      action: "login_success",
      ipAddress: ip,
      userAgent,
    })

    return { success: true }
  } catch (error) {
    console.error("Login error:", error)
    return { error: "Login failed. Please try again." }
  }
}

export async function verifyOTP(input: {
  code: string
  type: "email_verification" | "mfa" | "password_reset" | "transfer_confirmation"
  userId: string
}) {
  try {
    const { code, type, userId } = input
    const { ip, userAgent } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/otp")
    if (!rateLimit.allowed) {
      return { error: "Too many verification attempts. Please try again later." }
    }

    // Verify OTP
    const isValid = await verifyOTPToken(userId, code, type)
    if (!isValid) {
      return { error: "Invalid or expired verification code" }
    }

    // Handle different OTP types
    if (type === "email_verification") {
      await sql`
        UPDATE users SET is_email_verified = true WHERE id = ${userId}::uuid
      `
      await createAuditLog({
        userId,
        action: "email_verified",
        ipAddress: ip,
        userAgent,
      })
      return { success: true }
    }

    if (type === "mfa") {
      // Create session after MFA verification
      await createSession(userId, ip, userAgent)
      await createAuditLog({
        userId,
        action: "mfa_verified",
        ipAddress: ip,
        userAgent,
      })
      return { success: true }
    }

    if (type === "password_reset") {
      // Generate a temporary token for password reset
      const resetToken = crypto.randomUUID()
      return { success: true, token: resetToken }
    }

    return { success: true }
  } catch (error) {
    console.error("OTP verification error:", error)
    return { error: "Verification failed. Please try again." }
  }
}

export async function resendOTP(input: {
  type: "email_verification" | "mfa" | "password_reset"
  userId: string
}) {
  try {
    const { type, userId } = input
    const { ip } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/otp")
    if (!rateLimit.allowed) {
      return { error: "Too many requests. Please try again later." }
    }

    // Get user email
    const users = await sql`SELECT email FROM users WHERE id = ${userId}::uuid`
    if (users.length === 0) {
      return { error: "User not found" }
    }

    // Generate new OTP
    const otp = await createOTP(userId, type)

    const purpose =
      type === "email_verification" ? "email verification" : type === "mfa" ? "login verification" : "password reset"

    await sendEmail({
      to: users[0].email,
      subject: `Your SecureBank verification code`,
      html: getOTPEmailTemplate(otp, purpose),
    })

    return { success: true }
  } catch (error) {
    console.error("Resend OTP error:", error)
    return { error: "Failed to resend code. Please try again." }
  }
}

export async function requestPasswordReset(input: { email: string }) {
  try {
    const { email } = input
    const { ip, userAgent } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/login")
    if (!rateLimit.allowed) {
      return { error: "Too many requests. Please try again later." }
    }

    // Find user
    const users = await sql`
      SELECT id FROM users WHERE email = ${email.toLowerCase()}
    `

    // Always return success to prevent email enumeration
    if (users.length === 0) {
      return { success: true, userId: "dummy" }
    }

    const userId = users[0].id

    // Generate OTP
    const otp = await createOTP(userId, "password_reset")
    await sendEmail({
      to: email,
      subject: "Reset your SecureBank password",
      html: getOTPEmailTemplate(otp, "password reset"),
    })

    await createAuditLog({
      userId,
      action: "password_reset_request",
      ipAddress: ip,
      userAgent,
    })

    return { success: true, userId }
  } catch (error) {
    console.error("Password reset request error:", error)
    return { error: "Failed to process request. Please try again." }
  }
}

export async function resetPassword(input: {
  token: string
  userId: string
  password: string
}) {
  try {
    const { userId, password } = input
    const { ip, userAgent } = await getClientInfo()

    // Hash new password
    const passwordHash = await hashPassword(password)

    // Update password
    await sql`
      UPDATE users 
      SET password_hash = ${passwordHash}, 
          failed_login_attempts = 0, 
          locked_until = NULL
      WHERE id = ${userId}::uuid
    `

    // Invalidate all existing sessions
    await sql`DELETE FROM sessions WHERE user_id = ${userId}::uuid`

    await createAuditLog({
      userId,
      action: "password_reset_complete",
      ipAddress: ip,
      userAgent,
    })

    return { success: true }
  } catch (error) {
    console.error("Password reset error:", error)
    return { error: "Failed to reset password. Please try again." }
  }
}

export async function logout() {
  try {
    const user = await getSession()
    const { ip, userAgent } = await getClientInfo()

    if (user) {
      await createAuditLog({
        userId: user.id,
        action: "logout",
        ipAddress: ip,
        userAgent,
      })
    }

    await deleteSession()
    return { success: true }
  } catch (error) {
    console.error("Logout error:", error)
    return { error: "Logout failed" }
  }
}

export async function getCurrentUser() {
  try {
    return await getSession()
  } catch {
    return null
  }
}
