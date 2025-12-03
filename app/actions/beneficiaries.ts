"use server"

import { headers } from "next/headers"
import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"
import { createAuditLog } from "@/lib/security/audit"
import { beneficiarySchema, type BeneficiaryInput } from "@/lib/validations/beneficiary"

async function getClientInfo() {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0] || "unknown"
  const userAgent = headersList.get("user-agent") || "unknown"
  return { ip, userAgent }
}

export async function createBeneficiary(input: BeneficiaryInput) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    // Validate input
    const validated = beneficiarySchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { name, bankName, accountNumber, iban, bic, beneficiaryType } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Create beneficiary
    const result = await sql`
      INSERT INTO beneficiaries (user_id, name, bank_name, account_number, iban, bic, beneficiary_type)
      VALUES (
        ${user.id}::uuid, 
        ${name}, 
        ${bankName || null}, 
        ${accountNumber || null}, 
        ${iban || null}, 
        ${bic || null}, 
        ${beneficiaryType}
      )
      RETURNING id
    `

    await createAuditLog({
      userId: user.id,
      action: "beneficiary_created",
      entityType: "beneficiary",
      entityId: result[0].id,
      ipAddress: ip,
      userAgent,
      details: { name, beneficiaryType },
    })

    return { success: true, id: result[0].id }
  } catch (error) {
    console.error("Create beneficiary error:", error)
    return { error: "Failed to create beneficiary" }
  }
}

export async function updateBeneficiary(id: string, input: BeneficiaryInput) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    // Validate input
    const validated = beneficiarySchema.safeParse(input)
    if (!validated.success) {
      return { error: validated.error.errors[0].message }
    }

    const { name, bankName, accountNumber, iban, bic, beneficiaryType } = validated.data
    const { ip, userAgent } = await getClientInfo()

    // Check ownership
    const existing = await sql`
      SELECT id FROM beneficiaries 
      WHERE id = ${id}::uuid AND user_id = ${user.id}::uuid AND is_active = true
    `
    if (existing.length === 0) {
      return { error: "Beneficiary not found" }
    }

    // Update beneficiary
    await sql`
      UPDATE beneficiaries 
      SET 
        name = ${name},
        bank_name = ${bankName || null},
        account_number = ${accountNumber || null},
        iban = ${iban || null},
        bic = ${bic || null},
        beneficiary_type = ${beneficiaryType},
        updated_at = NOW()
      WHERE id = ${id}::uuid AND user_id = ${user.id}::uuid
    `

    await createAuditLog({
      userId: user.id,
      action: "beneficiary_updated",
      entityType: "beneficiary",
      entityId: id,
      ipAddress: ip,
      userAgent,
      details: { name, beneficiaryType },
    })

    return { success: true }
  } catch (error) {
    console.error("Update beneficiary error:", error)
    return { error: "Failed to update beneficiary" }
  }
}

export async function deleteBeneficiary(id: string) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    const { ip, userAgent } = await getClientInfo()

    // Soft delete (set is_active to false)
    const result = await sql`
      UPDATE beneficiaries 
      SET is_active = false, updated_at = NOW()
      WHERE id = ${id}::uuid AND user_id = ${user.id}::uuid AND is_active = true
      RETURNING name
    `

    if (result.length === 0) {
      return { error: "Beneficiary not found" }
    }

    await createAuditLog({
      userId: user.id,
      action: "beneficiary_deleted",
      entityType: "beneficiary",
      entityId: id,
      ipAddress: ip,
      userAgent,
      details: { name: result[0].name },
    })

    return { success: true }
  } catch (error) {
    console.error("Delete beneficiary error:", error)
    return { error: "Failed to delete beneficiary" }
  }
}

export async function getBeneficiaries() {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized", beneficiaries: [] }
    }

    const beneficiaries = await sql`
      SELECT id, name, bank_name, account_number, iban, bic, beneficiary_type
      FROM beneficiaries
      WHERE user_id = ${user.id}::uuid AND is_active = true
      ORDER BY name ASC
    `

    return { beneficiaries }
  } catch (error) {
    console.error("Get beneficiaries error:", error)
    return { error: "Failed to get beneficiaries", beneficiaries: [] }
  }
}
