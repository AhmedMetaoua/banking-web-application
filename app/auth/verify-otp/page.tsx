import type { Metadata } from "next"
import Link from "next/link"
import { Shield } from "lucide-react"
import { OTPVerificationForm } from "@/components/auth/otp-verification-form"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Verify OTP - SecureBank",
  description: "Verify your identity with OTP",
}

export const dynamic = "force-dynamic"

function OTPFormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <Skeleton className="mx-auto h-8 w-48" />
        <Skeleton className="mx-auto h-4 w-64" />
      </div>
      <div className="flex justify-center gap-2">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-12 w-10" />
        ))}
      </div>
      <Skeleton className="h-10 w-full" />
    </div>
  )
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

        {/* OTP Form - wrapped in Suspense for useSearchParams */}
        <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
          <Suspense fallback={<OTPFormSkeleton />}>
            <OTPVerificationForm />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
