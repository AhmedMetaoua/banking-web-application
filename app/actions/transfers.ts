"use server"

import { headers } from "next/headers"
import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"
import { createOTP, verifyOTP } from "@/lib/security/otp"
import { createAuditLog } from "@/lib/security/audit"
import { checkRateLimit } from "@/lib/security/rate-limit"
import { sendEmail, getOTPEmailTemplate, getTransferConfirmationTemplate } from "@/lib/email"
import { transferSchema } from "@/lib/validations/transfer"
import { createNotification } from "@/app/actions/notifications"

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

    const rateLimit = await checkRateLimit(ip, "/api/auth/otp")
    if (!rateLimit.allowed) {
      return { error: "Too many requests. Please try again later." }
    }

    const otp = await createOTP(userId, "transfer_confirmation")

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

    const validated = transferSchema.safeParse({
      beneficiaryId,
      amount,
      description,
      reference,
    })
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const rateLimit = await checkRateLimit(ip, "/api/transfer")
    if (!rateLimit.allowed) {
      return { error: "Transfer limit reached. Please try again later." }
    }

    const existingTransfer = await sql`
      SELECT id, status FROM transactions
      WHERE idempotency_key = ${idempotencyKey}
    `
    if (existingTransfer.length > 0) {
      if (existingTransfer[0].status === "completed") {
        return { error: "This transfer has already been processed" }
      }
      return { success: true, transactionId: existingTransfer[0].id }
    }

    if (amount >= 300) {
      if (!otp) {
        return { error: "Verification code required for this transfer" }
      }
      const isValidOtp = await verifyOTP(user.id, otp, "transfer_confirmation")
      if (!isValidOtp) {
        return { error: "Invalid or expired verification code" }
      }
    }

    const accounts = await sql`
      SELECT id, balance, currency FROM accounts
      WHERE user_id = ${user.id}::uuid AND is_active = true
      LIMIT 1
    `
    if (accounts.length === 0) {
      return { error: "Account not found" }
    }
    const account = accounts[0]

    const beneficiaries = await sql`
      SELECT id, name, beneficiary_type, account_number FROM beneficiaries
      WHERE id = ${beneficiaryId}::uuid AND user_id = ${user.id}::uuid AND is_active = true
    `
    if (beneficiaries.length === 0) {
      return { error: "Beneficiary not found" }
    }
    const beneficiary = beneficiaries[0]

    const fee =
      beneficiary.beneficiary_type === "international" ? 5.0 : beneficiary.beneficiary_type === "national" ? 1.0 : 0
    const totalAmount = amount + fee

    if (Number(account.balance) < totalAmount) {
      return { error: "Insufficient funds" }
    }

    const transactionType =
      beneficiary.beneficiary_type === "same_bank"
        ? "transfer_internal"
        : beneficiary.beneficiary_type === "national"
          ? "transfer_national"
          : "transfer_international"

    let recipientAccountId = null
    let recipientUserId = null
    if (beneficiary.beneficiary_type === "same_bank" && beneficiary.account_number) {
      const recipientAccounts = await sql`
        SELECT a.id, a.user_id FROM accounts a
        WHERE a.account_number = ${beneficiary.account_number} AND a.is_active = true
        LIMIT 1
      `
      if (recipientAccounts.length > 0) {
        recipientAccountId = recipientAccounts[0].id
        recipientUserId = recipientAccounts[0].user_id
      }
    }

    if (recipientAccountId) {
      const transactionResult = await sql`
        WITH debit_sender AS (
          UPDATE accounts 
          SET balance = balance - ${totalAmount}, updated_at = NOW()
          WHERE id = ${account.id}::uuid AND balance >= ${totalAmount}
          RETURNING id
        ),
        credit_recipient AS (
          UPDATE accounts 
          SET balance = balance + ${amount}, updated_at = NOW()
          WHERE id = ${recipientAccountId}::uuid
          RETURNING id
        )
        INSERT INTO transactions (
          idempotency_key, from_account_id, to_account_id, beneficiary_id, amount, currency,
          transaction_type, status, description, reference, fee, completed_at
        )
        SELECT 
          ${idempotencyKey}, 
          ${account.id}::uuid,
          ${recipientAccountId}::uuid,
          ${beneficiaryId}::uuid, 
          ${amount}, 
          ${account.currency},
          ${transactionType}, 
          'completed', 
          ${description || null}, 
          ${reference || null}, 
          ${fee},
          NOW()
        FROM debit_sender, credit_recipient
        RETURNING id
      `

      if (transactionResult.length === 0) {
        return { error: "Transfer failed. Please try again." }
      }

      const transactionId = transactionResult[0].id

      if (recipientUserId && recipientUserId !== user.id) {
        await createNotification({
          userId: recipientUserId,
          title: "Money Received",
          message: `You received ${account.currency} ${amount.toFixed(2)} from ${user.name}${description ? ` - ${description}` : ""}`,
          type: "transfer_received",
          relatedEntityType: "transaction",
          relatedEntityId: transactionId,
        })
      }

      await createNotification({
        userId: user.id,
        title: "Transfer Sent",
        message: `You sent ${account.currency} ${amount.toFixed(2)} to ${beneficiary.name}`,
        type: "transfer_sent",
        relatedEntityType: "transaction",
        relatedEntityId: transactionId,
      })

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
          recipientAccountId,
        },
      })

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
    } else {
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

      await createNotification({
        userId: user.id,
        title: "Transfer Sent",
        message: `You sent ${account.currency} ${amount.toFixed(2)} to ${beneficiary.name}`,
        type: "transfer_sent",
        relatedEntityType: "transaction",
        relatedEntityId: transactionId,
      })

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
    }
  } catch (error) {
    console.error("Execute transfer error:", error)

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
