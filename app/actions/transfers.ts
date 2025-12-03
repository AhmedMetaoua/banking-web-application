"use server"

import { headers } from "next/headers"
import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"
import { createOTP, verifyOTP } from "@/lib/security/otp"
import { createAuditLog } from "@/lib/security/audit"
import { checkRateLimit } from "@/lib/security/rate-limit"
import { sendEmail, getOTPEmailTemplate, getTransferConfirmationTemplate } from "@/lib/email"
import { transferSchema } from "@/lib/validations/transfer"

async function getClientInfo() {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0] || "unknown"
  const userAgent = headersList.get("user-agent") || "unknown"
  return { ip, userAgent }
}

export async function getBeneficiaryDetails(beneficiaryId: string) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    const beneficiaries = await sql`
      SELECT id, name, bank_name, account_number, iban, bic, beneficiary_type
      FROM beneficiaries
      WHERE id = ${beneficiaryId}::uuid AND user_id = ${user.id}::uuid AND is_active = true
    `

    if (beneficiaries.length === 0) {
      return { error: "Beneficiary not found" }
    }

    const b = beneficiaries[0]
    return {
      beneficiary: {
        id: b.id,
        name: b.name,
        bankName: b.bank_name,
        accountNumber: b.account_number,
        iban: b.iban,
        beneficiaryType: b.beneficiary_type,
      },
    }
  } catch (error) {
    console.error("Get beneficiary error:", error)
    return { error: "Failed to get beneficiary details" }
  }
}

export async function requestTransferOTP(userId: string) {
  try {
    const user = await getSession()
    if (!user || user.id !== userId) {
      return { error: "Unauthorized" }
    }

    const { ip } = await getClientInfo()

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/auth/otp")
    if (!rateLimit.allowed) {
      return { error: "Too many requests. Please try again later." }
    }

    // Generate OTP
    const otp = await createOTP(userId, "transfer_confirmation")

    // Send email
    await sendEmail({
      to: user.email,
      subject: "Transfer Verification Code - SecureBank",
      html: getOTPEmailTemplate(otp, "transfer confirmation"),
    })

    return { success: true }
  } catch (error) {
    console.error("Request transfer OTP error:", error)
    return { error: "Failed to send verification code" }
  }
}

export async function executeTransfer(input: {
  beneficiaryId: string
  amount: number
  description?: string
  reference?: string
  idempotencyKey: string
  otp?: string
}) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    const { beneficiaryId, amount, description, reference, idempotencyKey, otp } = input
    const { ip, userAgent } = await getClientInfo()

    // Validate input
    const validated = transferSchema.safeParse({
      beneficiaryId,
      amount,
      description,
      reference,
    })
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    // Check rate limit
    const rateLimit = await checkRateLimit(ip, "/api/transfer")
    if (!rateLimit.allowed) {
      return { error: "Transfer limit reached. Please try again later." }
    }

    // Check for duplicate transfer (idempotency)
    const existingTransfer = await sql`
      SELECT id, status FROM transactions
      WHERE idempotency_key = ${idempotencyKey}
    `
    if (existingTransfer.length > 0) {
      if (existingTransfer[0].status === "completed") {
        return { error: "This transfer has already been processed" }
      }
      // Return success for pending transfers (user might be retrying)
      return { success: true, transactionId: existingTransfer[0].id }
    }

    // OTP verification for large transfers (>= 500 EUR)
    if (amount >= 500) {
      if (!otp) {
        return { error: "Verification code required for this transfer" }
      }
      const isValidOtp = await verifyOTP(user.id, otp, "transfer_confirmation")
      if (!isValidOtp) {
        return { error: "Invalid or expired verification code" }
      }
    }

    // Get user's account
    const accounts = await sql`
      SELECT id, balance, currency FROM accounts
      WHERE user_id = ${user.id}::uuid AND is_active = true
      LIMIT 1
    `
    if (accounts.length === 0) {
      return { error: "Account not found" }
    }
    const account = accounts[0]

    // Get beneficiary
    const beneficiaries = await sql`
      SELECT id, name, beneficiary_type FROM beneficiaries
      WHERE id = ${beneficiaryId}::uuid AND user_id = ${user.id}::uuid AND is_active = true
    `
    if (beneficiaries.length === 0) {
      return { error: "Beneficiary not found" }
    }
    const beneficiary = beneficiaries[0]

    // Calculate fee
    const fee =
      beneficiary.beneficiary_type === "international" ? 5.0 : beneficiary.beneficiary_type === "national" ? 1.0 : 0
    const totalAmount = amount + fee

    // Check sufficient balance
    if (Number(account.balance) < totalAmount) {
      return { error: "Insufficient funds" }
    }

    // Determine transaction type
    const transactionType =
      beneficiary.beneficiary_type === "same_bank"
        ? "transfer_internal"
        : beneficiary.beneficiary_type === "national"
          ? "transfer_national"
          : "transfer_international"

    // Create transaction and update balance atomically
    const transactionResult = await sql`
      WITH updated_account AS (
        UPDATE accounts 
        SET balance = balance - ${totalAmount}, updated_at = NOW()
        WHERE id = ${account.id}::uuid AND balance >= ${totalAmount}
        RETURNING id
      )
      INSERT INTO transactions (
        idempotency_key, from_account_id, beneficiary_id, amount, currency,
        transaction_type, status, description, reference, fee, completed_at
      )
      SELECT 
        ${idempotencyKey}, 
        ${account.id}::uuid, 
        ${beneficiaryId}::uuid, 
        ${amount}, 
        ${account.currency},
        ${transactionType}, 
        'completed', 
        ${description || null}, 
        ${reference || null}, 
        ${fee},
        NOW()
      FROM updated_account
      RETURNING id
    `

    if (transactionResult.length === 0) {
      return { error: "Transfer failed. Please try again." }
    }

    const transactionId = transactionResult[0].id

    // Log the transfer
    await createAuditLog({
      userId: user.id,
      action: "transfer_completed",
      entityType: "transaction",
      entityId: transactionId,
      ipAddress: ip,
      userAgent,
      details: {
        amount,
        fee,
        beneficiaryId,
        beneficiaryName: beneficiary.name,
        transactionType,
      },
    })

    // Send confirmation email
    await sendEmail({
      to: user.email,
      subject: "Transfer Confirmation - SecureBank",
      html: getTransferConfirmationTemplate({
        amount: amount.toFixed(2),
        currency: account.currency,
        beneficiaryName: beneficiary.name,
        reference,
        date: new Date().toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      }),
    })

    return { success: true, transactionId }
  } catch (error) {
    console.error("Execute transfer error:", error)

    // Log failed transfer
    const user = await getSession()
    if (user) {
      const { ip, userAgent } = await getClientInfo()
      await createAuditLog({
        userId: user.id,
        action: "transfer_failed",
        ipAddress: ip,
        userAgent,
        details: { error: String(error), amount: input.amount },
      })
    }

    return { error: "Transfer failed. Please try again." }
  }
}
