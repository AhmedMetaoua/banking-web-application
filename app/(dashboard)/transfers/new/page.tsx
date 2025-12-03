import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { TransferForm } from "@/components/transfers/transfer-form"

export const metadata: Metadata = {
  title: "New Transfer - SecureBank",
  description: "Make a new transfer",
}

interface NewTransferPageProps {
  searchParams: Promise<{ beneficiary?: string }>
}

export default async function NewTransferPage({ searchParams }: NewTransferPageProps) {
  const user = await getSession()
  const { beneficiary: beneficiaryId } = await searchParams

  if (!user) {
    redirect("/auth/login")
  }

  // Get user's account
  const accounts = await sql`
    SELECT id, account_number, balance, currency
    FROM accounts
    WHERE user_id = ${user.id}::uuid AND is_active = true
    LIMIT 1
  `

  if (accounts.length === 0) {
    redirect("/dashboard")
  }

  // Get beneficiaries
  const beneficiaries = await sql`
    SELECT id, name, bank_name, account_number, iban, bic, beneficiary_type
    FROM beneficiaries
    WHERE user_id = ${user.id}::uuid AND is_active = true
    ORDER BY name ASC
  `

  const account = accounts[0]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back Link */}
      <Link
        href="/transfers"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to transfers
      </Link>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">New Transfer</h1>
        <p className="text-muted-foreground">Send money to a beneficiary securely</p>
      </div>

      {/* Transfer Form */}
      <div className="rounded-xl border border-border bg-card p-6">
        <TransferForm
          account={{
            id: account.id,
            accountNumber: account.account_number,
            balance: Number(account.balance),
            currency: account.currency,
          }}
          beneficiaries={beneficiaries.map(
            (b: {
              id: string
              name: string
              bank_name?: string
              account_number?: string
              iban?: string
              bic?: string
              beneficiary_type: string
            }) => ({
              id: b.id,
              name: b.name,
              bankName: b.bank_name,
              accountNumber: b.account_number,
              iban: b.iban,
              bic: b.bic,
              beneficiaryType: b.beneficiary_type,
            }),
          )}
          preselectedBeneficiaryId={beneficiaryId}
          userHasMfa={user.isMfaEnabled}
        />
      </div>
    </div>
  )
}
