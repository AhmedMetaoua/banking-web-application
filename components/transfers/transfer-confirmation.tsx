"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2, CheckCircle, Shield, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { formatCurrency } from "@/lib/utils/format"
import { executeTransfer, getBeneficiaryDetails, requestTransferOTP } from "@/app/actions/transfers"

interface TransferConfirmationProps {
  beneficiaryId: string
  amount: number
  description?: string
  reference?: string
  idempotencyKey: string
  userHasMfa: boolean
  userId: string
}

interface BeneficiaryDetails {
  id: string
  name: string
  bankName?: string
  accountNumber?: string
  iban?: string
  beneficiaryType: string
}

export function TransferConfirmation({
  beneficiaryId,
  amount,
  description,
  reference,
  idempotencyKey,
  userHasMfa,
  userId,
}: TransferConfirmationProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [beneficiary, setBeneficiary] = useState<BeneficiaryDetails | null>(null)
  const [requiresOtp, setRequiresOtp] = useState(false)
  const [otp, setOtp] = useState("")
  const [otpSent, setOtpSent] = useState(false)

  // Calculate fee
  const fee =
    beneficiary?.beneficiaryType === "international" ? 5.0 : beneficiary?.beneficiaryType === "national" ? 1.0 : 0
  const totalAmount = amount + fee

  // Load beneficiary details
  useEffect(() => {
    async function loadBeneficiary() {
      const result = await getBeneficiaryDetails(beneficiaryId)
      if (result.beneficiary) {
        setBeneficiary(result.beneficiary)
      }
    }
    loadBeneficiary()
  }, [beneficiaryId])

  // Check if OTP is required (transfers >= 500 EUR)
  useEffect(() => {
    if (amount >= 500) {
      setRequiresOtp(true)
    }
  }, [amount])

  async function handleSendOtp() {
    setIsLoading(true)
    try {
      const result = await requestTransferOTP(userId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Verification code sent to your email")
        setOtpSent(true)
      }
    } catch {
      toast.error("Failed to send verification code")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleConfirm() {
    if (requiresOtp && otp.length !== 6) {
      toast.error("Please enter the verification code")
      return
    }

    setIsLoading(true)
    try {
      const result = await executeTransfer({
        beneficiaryId,
        amount,
        description,
        reference,
        idempotencyKey,
        otp: requiresOtp ? otp : undefined,
      })

      if (result.error) {
        toast.error(result.error)
        if (result.error.includes("verification")) {
          setOtp("")
        }
        return
      }

      setIsSuccess(true)
      toast.success("Transfer completed successfully!")

      // Redirect after success
      setTimeout(() => {
        router.push("/dashboard")
        router.refresh()
      }, 2000)
    } catch {
      toast.error("Transfer failed. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  if (isSuccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
            <CheckCircle className="h-8 w-8 text-success" />
          </div>
          <h2 className="mt-6 text-xl font-semibold">Transfer Successful!</h2>
          <p className="mt-2 text-center text-muted-foreground">
            {formatCurrency(amount, "EUR")} has been sent to {beneficiary?.name}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Redirecting to dashboard...</p>
        </CardContent>
      </Card>
    )
  }

  if (!beneficiary) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Transfer Summary */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold">Transfer Details</h3>
          <div className="mt-4 space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">To</span>
              <span className="font-medium">{beneficiary.name}</span>
            </div>
            {beneficiary.bankName && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bank</span>
                <span>{beneficiary.bankName}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Account</span>
              <span className="font-mono text-sm">{beneficiary.iban || beneficiary.accountNumber}</span>
            </div>
            {description && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Description</span>
                <span className="text-right max-w-[200px] truncate">{description}</span>
              </div>
            )}
            {reference && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reference</span>
                <span>{reference}</span>
              </div>
            )}
            <div className="border-t border-border pt-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span>{formatCurrency(amount, "EUR")}</span>
              </div>
              {fee > 0 && (
                <div className="flex justify-between mt-1">
                  <span className="text-muted-foreground">Fee</span>
                  <span>{formatCurrency(fee, "EUR")}</span>
                </div>
              )}
              <div className="flex justify-between mt-2 text-lg font-bold">
                <span>Total</span>
                <span>{formatCurrency(totalAmount, "EUR")}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* OTP Verification for large transfers */}
      {requiresOtp && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Security Verification</h3>
                <p className="text-sm text-muted-foreground">Required for transfers of €500 or more</p>
              </div>
            </div>

            {!otpSent ? (
              <Button onClick={handleSendOtp} disabled={isLoading} className="w-full">
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Verification Code"
                )}
              </Button>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">Enter the 6-digit code sent to your email</p>
                <div className="flex justify-center">
                  <InputOTP maxLength={6} value={otp} onChange={(value) => setOtp(value)} disabled={isLoading}>
                    <InputOTPGroup>
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                      <InputOTPSlot index={5} />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="w-full text-center text-sm text-primary hover:underline"
                  disabled={isLoading}
                >
                  Resend code
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Warning */}
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Please verify all details before confirming. Transfers cannot be reversed once completed.
        </AlertDescription>
      </Alert>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1 bg-transparent" onClick={() => router.back()} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          className="flex-1"
          onClick={handleConfirm}
          disabled={isLoading || (requiresOtp && (!otpSent || otp.length !== 6))}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Confirm Transfer"
          )}
        </Button>
      </div>
    </div>
  )
}
