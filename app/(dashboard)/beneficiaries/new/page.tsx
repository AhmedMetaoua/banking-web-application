import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { BeneficiaryForm } from "@/components/beneficiaries/beneficiary-form"

export const metadata: Metadata = {
  title: "Add Beneficiary - SecureBank",
  description: "Add a new beneficiary",
}

export default async function NewBeneficiaryPage() {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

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
        <h1 className="text-2xl font-bold text-foreground">Add Beneficiary</h1>
        <p className="text-muted-foreground">Save a new recipient for transfers</p>
      </div>

      {/* Form */}
      <div className="rounded-xl border border-border bg-card p-6">
        <BeneficiaryForm />
      </div>
    </div>
  )
}
