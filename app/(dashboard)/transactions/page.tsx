import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { TransactionHistory } from "@/components/transactions/transaction-history"
import { TransactionFilters } from "@/components/transactions/transaction-filters"
import { ExportTransactions } from "@/components/transactions/export-transactions"

export const metadata: Metadata = {
  title: "Transactions - SecureBank",
  description: "View your transaction history",
}

interface TransactionsPageProps {
  searchParams: Promise<{
    page?: string
    type?: string
    status?: string
    from?: string
    to?: string
  }>
}

export default async function TransactionsPage({ searchParams }: TransactionsPageProps) {
  const user = await getSession()
  const params = await searchParams

  if (!user) {
    redirect("/auth/login")
  }

  const page = Number.parseInt(params.page || "1")
  const limit = 10
  const offset = (page - 1) * limit

  const transactions = await sql`
    SELECT 
      t.id, t.amount, t.currency, t.transaction_type, t.status, 
      t.description, t.reference, t.fee, t.created_at, t.completed_at,
      t.from_account_id, t.to_account_id,
      b.name as beneficiary_name,
      b.bank_name as beneficiary_bank,
      sender_acc.account_number as sender_account_number,
      sender_user.name as sender_name,
      CASE 
        WHEN t.from_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid) THEN 'outgoing'
        WHEN t.to_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid) THEN 'incoming'
        ELSE 'outgoing'
      END as direction
    FROM transactions t
    LEFT JOIN beneficiaries b ON t.beneficiary_id = b.id
    LEFT JOIN accounts sender_acc ON t.from_account_id = sender_acc.id
    LEFT JOIN users sender_user ON sender_acc.user_id = sender_user.id
    WHERE (
      t.from_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid)
      OR t.to_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid)
    )
    ${params.type && params.type !== "all" ? sql`AND t.transaction_type = ${params.type}` : sql``}
    ${params.status && params.status !== "all" ? sql`AND t.status = ${params.status}` : sql``}
    ${params.from ? sql`AND t.created_at >= ${params.from}::timestamp` : sql``}
    ${params.to ? sql`AND t.created_at <= ${params.to + "T23:59:59"}::timestamp` : sql``}
    ORDER BY t.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `

  const countResult = await sql`
    SELECT COUNT(*) as total
    FROM transactions t
    WHERE (
      t.from_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid)
      OR t.to_account_id IN (SELECT id FROM accounts WHERE user_id = ${user.id}::uuid)
    )
    ${params.type && params.type !== "all" ? sql`AND t.transaction_type = ${params.type}` : sql``}
    ${params.status && params.status !== "all" ? sql`AND t.status = ${params.status}` : sql``}
    ${params.from ? sql`AND t.created_at >= ${params.from}::timestamp` : sql``}
    ${params.to ? sql`AND t.created_at <= ${params.to + "T23:59:59"}::timestamp` : sql``}
  `

  const total = Number(countResult[0]?.total || 0)
  const totalPages = Math.ceil(total / limit)

  return (
    <div className="space-y-6">
      {/* Header - Added export button */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Transactions</h1>
          <p className="text-muted-foreground">View and filter your transaction history</p>
        </div>
        <ExportTransactions
          filters={{
            type: params.type,
            status: params.status,
            from: params.from,
            to: params.to,
          }}
        />
      </div>

      {/* Filters */}
      <TransactionFilters />

      {/* Transaction List */}
      <TransactionHistory transactions={transactions} currentPage={page} totalPages={totalPages} total={total} />
    </div>
  )
}
