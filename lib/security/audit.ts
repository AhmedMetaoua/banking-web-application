import { sql } from "@/lib/db"

export type AuditAction =
  | "login_success"
  | "login_failed"
  | "logout"
  | "register"
  | "password_reset_request"
  | "password_reset_complete"
  | "password_change"
  | "mfa_enabled"
  | "mfa_disabled"
  | "mfa_verified"
  | "email_verified"
  | "profile_updated"
  | "beneficiary_created"
  | "beneficiary_updated"
  | "beneficiary_deleted"
  | "transfer_initiated"
  | "transfer_completed"
  | "transfer_failed"

export async function createAuditLog(params: {
  userId?: string | null
  action: AuditAction
  entityType?: string
  entityId?: string
  ipAddress?: string
  userAgent?: string
  details?: Record<string, unknown>
}): Promise<void> {
  const { userId, action, entityType, entityId, ipAddress, userAgent, details } = params

  await sql`
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
    VALUES (
      ${userId ? userId : null}::uuid,
      ${action},
      ${entityType || null},
      ${entityId ? entityId : null}::uuid,
      ${ipAddress || null},
      ${userAgent || null},
      ${details ? JSON.stringify(details) : null}::jsonb
    )
  `
}
