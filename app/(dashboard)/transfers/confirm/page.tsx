import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getSession } from "@/lib/security/session"
import { TransferConfirmation } from "@/components/transfers/transfer-confirmation"

export const metadata: Metadata = {
  title: "Confirm Transfer - SecureBank",
  description: "Confirm your transfer",
}

interface ConfirmTransferPageProps {
  searchParams: Promise<{
    beneficiaryId?: string
    amount?: string
    description?: string
    reference?: string
    idempotencyKey?: string
  }>
}

export default async function ConfirmTransferPage({ searchParams }: ConfirmTransferPageProps) {
  const user = await getSession()
  const params = await searchParams

  if (!user) {
    redirect("/auth/login")
  }

  if (!params.beneficiaryId || !params.amount || !params.idempotencyKey) {
    redirect("/transfers/new")
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back Link */}
      <Link
        href="/transfers/new"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to transfer
      </Link>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Confirm Transfer</h1>
        <p className="text-muted-foreground">Review and confirm your transfer details</p>
      </div>

      {/* Confirmation */}
      <TransferConfirmation
        beneficiaryId={params.beneficiaryId}
        amount={Number.parseFloat(params.amount)}
        description={params.description}
        reference={params.reference}
        idempotencyKey={params.idempotencyKey}
        userHasMfa={user.isMfaEnabled}
        userId={user.id}
      />
    </div>
  )
}
