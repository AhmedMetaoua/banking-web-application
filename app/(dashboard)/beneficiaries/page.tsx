import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus, Users } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { Button } from "@/components/ui/button"
import { BeneficiaryList } from "@/components/beneficiaries/beneficiary-list"

export const metadata: Metadata = {
  title: "Beneficiaries - SecureBank",
  description: "Manage your beneficiaries",
}

export default async function BeneficiariesPage() {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

  const beneficiaries = await sql`
    SELECT id, name, bank_name, account_number, iban, bic, beneficiary_type, created_at
    FROM beneficiaries
    WHERE user_id = ${user.id}::uuid AND is_active = true
    ORDER BY name ASC
  `

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Beneficiaries</h1>
          <p className="text-muted-foreground">Manage your saved recipients</p>
        </div>
        <Button asChild>
          <Link href="/beneficiaries/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Beneficiary
          </Link>
        </Button>
      </div>

      {/* Beneficiary List */}
      {beneficiaries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 py-16">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Users className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">No beneficiaries yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Add your first beneficiary to start making transfers</p>
          <Button asChild className="mt-6">
            <Link href="/beneficiaries/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Beneficiary
            </Link>
          </Button>
        </div>
      ) : (
        <BeneficiaryList beneficiaries={beneficiaries} />
      )}
    </div>
  )
}
