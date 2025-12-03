"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, AlertCircle, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatCurrency, generateIdempotencyKey } from "@/lib/utils/format"

const transferFormSchema = z.object({
  beneficiaryId: z.string().uuid("Please select a beneficiary"),
  amount: z.string().refine((val) => {
    const num = Number.parseFloat(val)
    return !isNaN(num) && num > 0 && num <= 1000000
  }, "Amount must be between 0.01 and 1,000,000"),
  description: z.string().max(255).optional(),
  reference: z.string().max(255).optional(),
})

type TransferFormData = z.infer<typeof transferFormSchema>

interface Beneficiary {
  id: string
  name: string
  bankName?: string
  accountNumber?: string
  iban?: string
  bic?: string
  beneficiaryType: string
}

interface TransferFormProps {
  account: {
    id: string
    accountNumber: string
    balance: number
    currency: string
  }
  beneficiaries: Beneficiary[]
  preselectedBeneficiaryId?: string
  userHasMfa: boolean
}

export function TransferForm({ account, beneficiaries, preselectedBeneficiaryId, userHasMfa }: TransferFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TransferFormData>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      beneficiaryId: preselectedBeneficiaryId || "",
      amount: "",
      description: "",
      reference: "",
    },
  })

  const selectedBeneficiaryId = watch("beneficiaryId")
  const amountStr = watch("amount")
  const amount = Number.parseFloat(amountStr) || 0

  const selectedBeneficiary = useMemo(
    () => beneficiaries.find((b) => b.id === selectedBeneficiaryId),
    [beneficiaries, selectedBeneficiaryId],
  )

  // Calculate fee based on transfer type
  const fee = useMemo(() => {
    if (!selectedBeneficiary) return 0
    switch (selectedBeneficiary.beneficiaryType) {
      case "international":
        return 5.0
      case "national":
        return 1.0
      default:
        return 0
    }
  }, [selectedBeneficiary])

  const totalAmount = amount + fee
  const insufficientFunds = totalAmount > account.balance

  async function onSubmit(data: TransferFormData) {
    if (insufficientFunds) {
      toast.error("Insufficient funds")
      return
    }

    setIsLoading(true)
    try {
      const idempotencyKey = generateIdempotencyKey()

      // Redirect to confirmation page
      const params = new URLSearchParams({
        beneficiaryId: data.beneficiaryId,
        amount: data.amount,
        idempotencyKey,
        ...(data.description && { description: data.description }),
        ...(data.reference && { reference: data.reference }),
      })

      router.push(`/transfers/confirm?${params.toString()}`)
    } catch {
      toast.error("An unexpected error occurred")
      setIsLoading(false)
    }
  }

  if (beneficiaries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <UserPlus className="h-12 w-12 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-semibold">No beneficiaries</h3>
        <p className="mt-1 text-sm text-muted-foreground">Add a beneficiary before making a transfer</p>
        <Button asChild className="mt-6">
          <Link href="/beneficiaries/new">Add Beneficiary</Link>
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* From Account */}
      <div className="rounded-lg bg-muted/50 p-4">
        <p className="text-sm text-muted-foreground">From Account</p>
        <p className="font-mono text-sm">•••• {account.accountNumber.slice(-4)}</p>
        <p className="mt-1 text-lg font-semibold">{formatCurrency(account.balance, account.currency)} available</p>
      </div>

      {/* Beneficiary Selection */}
      <div className="space-y-2">
        <Label htmlFor="beneficiaryId">To Beneficiary</Label>
        <Select
          value={selectedBeneficiaryId}
          onValueChange={(value) => setValue("beneficiaryId", value)}
          disabled={isLoading}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a beneficiary" />
          </SelectTrigger>
          <SelectContent>
            {beneficiaries.map((beneficiary) => (
              <SelectItem key={beneficiary.id} value={beneficiary.id}>
                <div className="flex flex-col">
                  <span>{beneficiary.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {beneficiary.bankName || beneficiary.beneficiaryType}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.beneficiaryId && <p className="text-sm text-destructive">{errors.beneficiaryId.message}</p>}
        <p className="text-xs text-muted-foreground">
          <Link href="/beneficiaries/new" className="text-primary hover:underline">
            + Add new beneficiary
          </Link>
        </p>
      </div>

      {/* Selected beneficiary details */}
      {selectedBeneficiary && (
        <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm">
          <p className="font-medium">{selectedBeneficiary.name}</p>
          {selectedBeneficiary.bankName && <p className="text-muted-foreground">{selectedBeneficiary.bankName}</p>}
          <p className="font-mono text-xs text-muted-foreground mt-1">
            {selectedBeneficiary.iban || selectedBeneficiary.accountNumber}
          </p>
        </div>
      )}

      {/* Amount */}
      <div className="space-y-2">
        <Label htmlFor="amount">Amount ({account.currency})</Label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {account.currency === "EUR" ? "€" : "$"}
          </span>
          <Input
            id="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            className="pl-8"
            disabled={isLoading}
            {...register("amount")}
          />
        </div>
        {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          placeholder="What's this transfer for?"
          rows={2}
          disabled={isLoading}
          {...register("description")}
        />
        {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
      </div>

      {/* Reference */}
      <div className="space-y-2">
        <Label htmlFor="reference">Reference (Optional)</Label>
        <Input id="reference" placeholder="Invoice number, etc." disabled={isLoading} {...register("reference")} />
        {errors.reference && <p className="text-sm text-destructive">{errors.reference.message}</p>}
      </div>

      {/* Summary */}
      {amount > 0 && (
        <div className="space-y-2 rounded-lg border border-border p-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Transfer amount</span>
            <span>{formatCurrency(amount, account.currency)}</span>
          </div>
          {fee > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Transfer fee</span>
              <span>{formatCurrency(fee, account.currency)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span>{formatCurrency(totalAmount, account.currency)}</span>
          </div>
        </div>
      )}

      {/* Insufficient funds warning */}
      {insufficientFunds && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Insufficient funds. Your available balance is {formatCurrency(account.balance, account.currency)}.
          </AlertDescription>
        </Alert>
      )}

      {/* MFA Warning */}
      {amount >= 500 && !userHasMfa && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Transfers of {formatCurrency(500, account.currency)} or more require two-factor authentication.{" "}
            <Link href="/settings" className="font-medium text-primary hover:underline">
              Enable MFA
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {/* Submit */}
      <Button
        type="submit"
        className="w-full"
        disabled={isLoading || insufficientFunds || !selectedBeneficiaryId || amount <= 0}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          "Continue to Confirm"
        )}
      </Button>
    </form>
  )
}
