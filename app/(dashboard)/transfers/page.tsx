import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus, ArrowLeftRight, ArrowUpRight, ArrowDownLeft } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Transfers - SecureBank",
  description: "Make and manage transfers",
}

export default async function TransfersPage() {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

  // Get user's primary account
  const accounts = await sql`
    SELECT id, account_number, balance, currency
    FROM accounts
    WHERE user_id = ${user.id}::uuid AND is_active = true
    LIMIT 1
  `

  // Get beneficiaries count
  const beneficiariesResult = await sql`
    SELECT COUNT(*) as count FROM beneficiaries
    WHERE user_id = ${user.id}::uuid AND is_active = true
  `

  const recentTransfers = await sql`
    SELECT 
      t.id, t.amount, t.currency, t.transaction_type, t.status, 
      t.description, t.created_at,
      b.name as beneficiary_name,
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
    AND t.transaction_type IN ('transfer_internal', 'transfer_national', 'transfer_international')
    ORDER BY t.created_at DESC
    LIMIT 5
  `

  const account = accounts[0]
  const beneficiariesCount = Number(beneficiariesResult[0]?.count || 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Transfers</h1>
          <p className="text-muted-foreground">Send money to your beneficiaries</p>
        </div>
        <Button asChild>
          <Link href="/transfers/new">
            <Plus className="mr-2 h-4 w-4" />
            New Transfer
          </Link>
        </Button>
      </div>

      {/* Account Balance Card */}
      {account && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Available Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{formatCurrency(Number(account.balance), account.currency)}</p>
            <p className="mt-1 text-sm text-muted-foreground">Account: •••• {account.account_number.slice(-4)}</p>
          </CardContent>
        </Card>
      )}

      {/* Transfer Options */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Transfer to Beneficiary */}
        <Link href="/transfers/new">
          <Card className="h-full cursor-pointer transition-colors hover:bg-muted/50">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <ArrowLeftRight className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold">To Beneficiary</p>
                <p className="text-sm text-muted-foreground">{beneficiariesCount} saved recipients</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        {/* Internal Transfer */}
        <Link href="/transfers/internal">
          <Card className="h-full cursor-pointer transition-colors hover:bg-muted/50">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
                <ArrowLeftRight className="h-6 w-6 text-accent" />
              </div>
              <div>
                <p className="font-semibold">Internal Transfer</p>
                <p className="text-sm text-muted-foreground">Between your accounts</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        {/* Quick Send */}
        <Link href="/transfers/new">
          <Card className="h-full cursor-pointer transition-colors hover:bg-muted/50">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
                <Plus className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="font-semibold">Quick Send</p>
                <p className="text-sm text-muted-foreground">To new recipient</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Transfers</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/transactions">View All</Link>
          </Button>
        </div>
        <Card>
          {recentTransfers.length === 0 ? (
            <CardContent className="py-8 text-center text-muted-foreground">
              No recent transfers. Make your first transfer to get started.
            </CardContent>
          ) : (
            <CardContent className="p-0 divide-y divide-border">
              {recentTransfers.map((transfer) => {
                const isOutgoing = transfer.direction === "outgoing"
                const amount = Number(transfer.amount)

                return (
                  <div key={transfer.id} className="flex items-center justify-between p-4 hover:bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-full shrink-0",
                          isOutgoing ? "bg-destructive/10" : "bg-green-500/10",
                        )}
                      >
                        {isOutgoing ? (
                          <ArrowUpRight className="h-5 w-5 text-destructive" />
                        ) : (
                          <ArrowDownLeft className="h-5 w-5 text-green-500" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">
                          {isOutgoing
                            ? transfer.beneficiary_name || transfer.description || "Transfer"
                            : transfer.sender_name || "Incoming Transfer"}
                        </p>
                        <p className="text-sm text-muted-foreground">{formatDate(transfer.created_at)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn("font-semibold", isOutgoing ? "text-destructive" : "text-green-500")}>
                        {isOutgoing ? "-" : "+"}
                        {formatCurrency(amount, transfer.currency)}
                      </p>
                      <Badge variant={transfer.status === "completed" ? "default" : "secondary"} className="mt-1">
                        {transfer.status}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  )
}
