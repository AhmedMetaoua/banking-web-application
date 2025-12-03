"use server"

import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"
import { formatCurrency, formatDate } from "@/lib/utils/format"

interface ExportFilters {
  type?: string
  status?: string
  from?: string
  to?: string
}

export async function exportTransactions(input: {
  format: "csv" | "json"
  filters?: ExportFilters
}) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    const { format, filters } = input

    const transactions = await sql`
      SELECT 
        t.id, t.amount, t.currency, t.transaction_type, t.status, 
        t.description, t.reference, t.fee, t.created_at, t.completed_at,
        b.name as beneficiary_name,
        b.bank_name as beneficiary_bank,
        CASE 
          WHEN a_from.user_id = ${user.id}::uuid THEN 'outgoing'
          ELSE 'incoming'
        END as direction,
        CASE 
          WHEN a_from.user_id = ${user.id}::uuid THEN b.name
          ELSE sender.name
        END as counterparty_name
      FROM transactions t
      LEFT JOIN beneficiaries b ON t.beneficiary_id = b.id
      LEFT JOIN accounts a_from ON t.from_account_id = a_from.id
      LEFT JOIN accounts a_to ON t.to_account_id = a_to.id
      LEFT JOIN users sender ON a_from.user_id = sender.id
      WHERE (a_from.user_id = ${user.id}::uuid OR a_to.user_id = ${user.id}::uuid)
      ${filters?.type && filters.type !== "all" ? sql`AND t.transaction_type = ${filters.type}` : sql``}
      ${filters?.status && filters.status !== "all" ? sql`AND t.status = ${filters.status}` : sql``}
      ${filters?.from ? sql`AND t.created_at >= ${filters.from}::timestamp` : sql``}
      ${filters?.to ? sql`AND t.created_at <= ${filters.to + "T23:59:59"}::timestamp` : sql``}
      ORDER BY t.created_at DESC
      LIMIT 1000
    `

    if (format === "json") {
      const data = JSON.stringify(transactions, null, 2)
      return { data }
    }

    const headers = ["Date", "Reference", "Direction", "Type", "Counterparty", "Description", "Amount", "Fee", "Status"]

    const rows = transactions.map((t) => [
      formatDate(t.created_at),
      t.reference || "",
      t.direction === "incoming" ? "Received" : "Sent",
      t.transaction_type,
      t.counterparty_name || t.beneficiary_name || "",
      t.description || "",
      `${t.direction === "incoming" ? "+" : "-"}${formatCurrency(Number(t.amount), t.currency)}`,
      formatCurrency(Number(t.fee || 0), t.currency),
      t.status,
    ])

    const csvContent = [headers.join(","), ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n")

    return { data: csvContent }
  } catch (error) {
    console.error("Export transactions error:", error)
    return { error: "Failed to export transactions" }
  }
}
