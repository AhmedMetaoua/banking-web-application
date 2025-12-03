import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus, ArrowLeftRight } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCurrency } from "@/lib/utils/format"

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
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
                <Plus className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="font-semibold">Quick Send</p>
                <p className="text-sm text-muted-foreground">To new recipient</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Transfers */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Transfers</h2>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Your recent transfers will appear here
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
