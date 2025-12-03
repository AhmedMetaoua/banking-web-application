import type { Metadata } from "next"
import Link from "next/link"
import { Shield } from "lucide-react"
import { OTPVerificationForm } from "@/components/auth/otp-verification-form"

export const metadata: Metadata = {
  title: "Verify OTP - SecureBank",
  description: "Verify your identity with OTP",
}

export default function VerifyOTPPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-2xl font-semibold text-foreground">SecureBank</span>
          </Link>
          <p className="mt-2 text-muted-foreground">Enter verification code</p>
        </div>

        {/* OTP Form */}
        <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
          <OTPVerificationForm />
        </div>
      </div>
    </div>
  )
}
