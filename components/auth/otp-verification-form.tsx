"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, Mail } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { verifyOTP, resendOTP } from "@/app/actions/auth"

export function OTPVerificationForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [otp, setOtp] = useState("")
  const [countdown, setCountdown] = useState(0)

  const type = searchParams.get("type") as "email_verification" | "mfa" | "password_reset" | null
  const userId = searchParams.get("userId")

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  async function handleVerify() {
    if (otp.length !== 6 || !type || !userId) return

    setIsLoading(true)
    try {
      const result = await verifyOTP({ code: otp, type, userId })

      if (result.error) {
        toast.error(result.error)
        setOtp("")
        return
      }

      if (type === "email_verification") {
        toast.success("Email verified successfully!")
        router.push("/auth/login")
      } else if (type === "mfa") {
        toast.success("Verification successful!")
        router.push("/dashboard")
        router.refresh()
      } else if (type === "password_reset") {
        router.push(`/auth/reset-password?token=${result.token}&userId=${userId}`)
      }
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleResend() {
    if (!type || !userId) return

    setIsResending(true)
    try {
      const result = await resendOTP({ type, userId })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success("A new code has been sent to your email")
      setCountdown(60)
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsResending(false)
    }
  }

  const getTitle = () => {
    switch (type) {
      case "email_verification":
        return "Verify your email"
      case "mfa":
        return "Two-factor authentication"
      case "password_reset":
        return "Reset password"
      default:
        return "Verification"
    }
  }

  const getDescription = () => {
    switch (type) {
      case "email_verification":
        return "We've sent a 6-digit code to your email address. Enter it below to verify your account."
      case "mfa":
        return "Enter the 6-digit code from your authenticator app or email to continue."
      case "password_reset":
        return "We've sent a 6-digit code to your email address. Enter it below to reset your password."
      default:
        return "Enter the 6-digit code to continue."
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Mail className="h-6 w-6 text-primary" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">{getTitle()}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{getDescription()}</p>
      </div>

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

      <Button onClick={handleVerify} className="w-full" disabled={otp.length !== 6 || isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Verifying...
          </>
        ) : (
          "Verify"
        )}
      </Button>

      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          Didn&apos;t receive the code?{" "}
          {countdown > 0 ? (
            <span>Resend in {countdown}s</span>
          ) : (
            <button
              onClick={handleResend}
              disabled={isResending}
              className="font-medium text-primary hover:underline disabled:opacity-50"
            >
              {isResending ? "Sending..." : "Resend code"}
            </button>
          )}
        </p>
      </div>
    </div>
  )
}
