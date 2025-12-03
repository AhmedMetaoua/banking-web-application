import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { DashboardOverview } from "@/components/dashboard/overview"
import { RecentTransactions } from "@/components/dashboard/recent-transactions"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { AccountCard } from "@/components/dashboard/account-card"

export const metadata: Metadata = {
  title: "Dashboard - SecureBank",
  description: "Your banking dashboard",
}

export default async function DashboardPage() {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

  // Fetch user accounts
  const accounts = await sql`
    SELECT id, account_number, account_type, balance, currency
    FROM accounts
    WHERE user_id = ${user.id}::uuid AND is_active = true
  `

  // Fetch recent transactions
  const transactions = await sql`
    SELECT 
      t.id, t.amount, t.currency, t.transaction_type, t.status, 
      t.description, t.reference, t.created_at,
      b.name as beneficiary_name
    FROM transactions t
    LEFT JOIN beneficiaries b ON t.beneficiary_id = b.id
    LEFT JOIN accounts a ON t.from_account_id = a.id
    WHERE a.user_id = ${user.id}::uuid
    ORDER BY t.created_at DESC
    LIMIT 5
  `

  // Calculate total balance
  const totalBalance = accounts.reduce((sum: number, acc: { balance: number }) => sum + Number(acc.balance), 0)

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Welcome back, {user.name.split(" ")[0]}</h1>
        <p className="text-muted-foreground">Here&apos;s an overview of your accounts</p>
      </div>

      {/* Overview Cards */}
      <DashboardOverview totalBalance={totalBalance} accountsCount={accounts.length} />

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Accounts Section */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-semibold">Your Accounts</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {accounts.map(
              (account: {
                id: string
                account_number: string
                account_type: string
                balance: number
                currency: string
              }) => (
                <AccountCard
                  key={account.id}
                  accountNumber={account.account_number}
                  accountType={account.account_type}
                  balance={Number(account.balance)}
                  currency={account.currency}
                />
              ),
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Quick Actions</h2>
          <QuickActions />
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Transactions</h2>
          <a href="/transactions" className="text-sm text-primary hover:underline">
            View all
          </a>
        </div>
        <RecentTransactions transactions={transactions} />
      </div>
    </div>
  )
}
