import type { Metadata } from "next"
import { redirect, notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { BeneficiaryForm } from "@/components/beneficiaries/beneficiary-form"

export const metadata: Metadata = {
  title: "Edit Beneficiary - SecureBank",
  description: "Edit beneficiary details",
}

interface EditBeneficiaryPageProps {
  params: Promise<{ id: string }>
}

export default async function EditBeneficiaryPage({ params }: EditBeneficiaryPageProps) {
  const user = await getSession()
  const { id } = await params

  if (!user) {
    redirect("/auth/login")
  }

  const beneficiaries = await sql`
    SELECT id, name, bank_name, account_number, iban, bic, beneficiary_type
    FROM beneficiaries
    WHERE id = ${id}::uuid AND user_id = ${user.id}::uuid AND is_active = true
  `

  if (beneficiaries.length === 0) {
    notFound()
  }

  const beneficiary = beneficiaries[0]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back Link */}
      <Link
        href="/beneficiaries"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to beneficiaries
      </Link>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Edit Beneficiary</h1>
        <p className="text-muted-foreground">Update recipient details</p>
      </div>

      {/* Form */}
      <div className="rounded-xl border border-border bg-card p-6">
        <BeneficiaryForm
          beneficiary={{
            id: beneficiary.id,
            name: beneficiary.name,
            bankName: beneficiary.bank_name,
            accountNumber: beneficiary.account_number,
            iban: beneficiary.iban,
            bic: beneficiary.bic,
            beneficiaryType: beneficiary.beneficiary_type,
          }}
        />
      </div>
    </div>
  )
}
