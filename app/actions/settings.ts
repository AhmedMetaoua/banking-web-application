"use server"

import { headers } from "next/headers"
import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"
import { hashPassword, verifyPassword } from "@/lib/security/password"
import { createOTP, verifyOTP } from "@/lib/security/otp"
import { createAuditLog } from "@/lib/security/audit"
import { sendEmail, getOTPEmailTemplate } from "@/lib/email"
import { updateProfileSchema, type UpdateProfileInput } from "@/lib/validations/profile"
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validations/auth"

async function getClientInfo() {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0] || "unknown"
  const userAgent = headersList.get("user-agent") || "unknown"
  return { ip, userAgent }
}

export async function updateProfile(input: UpdateProfileInput) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    // Validate input
    const validated = updateProfileSchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { name, phone } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Update user
    await sql`
      UPDATE users 
      SET 
        name = COALESCE(${name || null}, name),
        phone = ${phone || null},
        updated_at = NOW()
      WHERE id = ${user.id}::uuid
    `

    await createAuditLog({
      userId: user.id,
      action: "profile_updated",
      ipAddress: ip,
      userAgent,
      details: { name, phone },
    })

    return { success: true }
  } catch (error) {
    console.error("Update profile error:", error)
    return { error: "Failed to update profile" }
  }
}

export async function changePassword(input: ChangePasswordInput) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    // Validate input
    const validated = changePasswordSchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { currentPassword, newPassword } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Get current password hash
    const users = await sql`
      SELECT password_hash FROM users WHERE id = ${user.id}::uuid
    `
    if (users.length === 0) {
      return { error: "User not found" }
    }

    // Verify current password
    const isValid = await verifyPassword(users[0].password_hash, currentPassword)
    if (!isValid) {
      return { error: "Current password is incorrect" }
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword)

    // Update password
    await sql`
      UPDATE users 
      SET password_hash = ${newPasswordHash}, updated_at = NOW()
      WHERE id = ${user.id}::uuid
    `

    await createAuditLog({
      userId: user.id,
      action: "password_change",
      ipAddress: ip,
      userAgent,
    })

    return { success: true }
  } catch (error) {
    console.error("Change password error:", error)
    return { error: "Failed to change password" }
  }
}

export async function toggleMfa(userId: string, enable: boolean) {
  try {
    const user = await getSession()
    if (!user || user.id !== userId) {
      return { error: "Unauthorized" }
    }

    const { ip, userAgent } = await getClientInfo()

    await sql`
      UPDATE users 
      SET is_mfa_enabled = ${enable}, updated_at = NOW()
      WHERE id = ${userId}::uuid
    `

    await createAuditLog({
      userId,
      action: enable ? "mfa_enabled" : "mfa_disabled",
      ipAddress: ip,
      userAgent,
    })

    return { success: true }
  } catch (error) {
    console.error("Toggle MFA error:", error)
    return { error: "Failed to update MFA settings" }
  }
}

export async function requestMfaOtp(userId: string) {
  try {
    const user = await getSession()
    if (!user || user.id !== userId) {
      return { error: "Unauthorized" }
    }

    // Generate OTP
    const otp = await createOTP(userId, "mfa")

    // Send email
    await sendEmail({
      to: user.email,
      subject: "MFA Setup Verification - SecureBank",
      html: getOTPEmailTemplate(otp, "MFA setup"),
    })

    return { success: true }
  } catch (error) {
    console.error("Request MFA OTP error:", error)
    return { error: "Failed to send verification code" }
  }
}

export async function verifyMfaSetup(input: {
  userId: string
  otp: string
  enable: boolean
}) {
  try {
    const user = await getSession()
    if (!user || user.id !== input.userId) {
      return { error: "Unauthorized" }
    }

    const { userId, otp, enable } = input
    const { ip, userAgent } = await getClientInfo()

    // Verify OTP
    const isValid = await verifyOTP(userId, otp, "mfa")
    if (!isValid) {
      return { error: "Invalid or expired verification code" }
    }

    // Update MFA status
    await sql`
      UPDATE users 
      SET is_mfa_enabled = ${enable}, updated_at = NOW()
      WHERE id = ${userId}::uuid
    `

    await createAuditLog({
      userId,
      action: enable ? "mfa_enabled" : "mfa_disabled",
      ipAddress: ip,
      userAgent,
    })

    return { success: true }
  } catch (error) {
    console.error("Verify MFA setup error:", error)
    return { error: "Verification failed" }
  }
}

export async function requestEmailChangeOtp(userId: string, newEmail: string) {
  try {
    const user = await getSession()
    if (!user || user.id !== userId) {
      return { error: "Unauthorized" }
    }

    // Check if email is already in use
    const existingUser = await sql`
      SELECT id FROM users WHERE email = ${newEmail.toLowerCase()} AND id != ${userId}::uuid
    `
    if (existingUser.length > 0) {
      return { error: "This email is already in use" }
    }

    // Generate OTP
    const otp = await createOTP(userId, "email_change")

    // Send email to NEW address for verification
    await sendEmail({
      to: newEmail,
      subject: "Verify Your New Email - SecureBank",
      html: getOTPEmailTemplate(otp, "email change"),
    })

    return { success: true }
  } catch (error) {
    console.error("Request email change OTP error:", error)
    return { error: "Failed to send verification code" }
  }
}

export async function verifyEmailChange(input: {
  userId: string
  newEmail: string
  otp: string
}) {
  try {
    const user = await getSession()
    if (!user || user.id !== input.userId) {
      return { error: "Unauthorized" }
    }

    const { userId, newEmail, otp } = input
    const { ip, userAgent } = await getClientInfo()

    // Verify OTP
    const isValid = await verifyOTP(userId, otp, "email_change")
    if (!isValid) {
      return { error: "Invalid or expired verification code" }
    }

    // Update email
    await sql`
      UPDATE users 
      SET email = ${newEmail.toLowerCase()}, is_email_verified = true, updated_at = NOW()
      WHERE id = ${userId}::uuid
    `

    await createAuditLog({
      userId,
      action: "email_changed",
      ipAddress: ip,
      userAgent,
      details: { oldEmail: user.email, newEmail },
    })

    return { success: true }
  } catch (error) {
    console.error("Verify email change error:", error)
    return { error: "Failed to change email" }
  }
}
