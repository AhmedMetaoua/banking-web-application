"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Mail } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { requestEmailChangeOtp, verifyEmailChange } from "@/app/actions/settings"

interface EmailChangeDialogProps {
  userId: string
  currentEmail: string
}

export function EmailChangeDialog({ userId, currentEmail }: EmailChangeDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<"email" | "verify">("email")
  const [newEmail, setNewEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  async function handleRequestOtp() {
    if (!newEmail || newEmail === currentEmail) {
      toast.error("Please enter a different email address")
      return
    }

    setIsLoading(true)
    try {
      const result = await requestEmailChangeOtp(userId, newEmail)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success("Verification code sent to your new email")
      setStep("verify")
    } catch {
      toast.error("Failed to send verification code")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVerify() {
    if (otp.length !== 6) return

    setIsLoading(true)
    try {
      const result = await verifyEmailChange({ userId, newEmail, otp })
      if (result.error) {
        toast.error(result.error)
        setOtp("")
        return
      }
      toast.success("Email changed successfully")
      setOpen(false)
      resetState()
      router.refresh()
    } catch {
      toast.error("Verification failed")
    } finally {
      setIsLoading(false)
    }
  }

  function resetState() {
    setStep("email")
    setNewEmail("")
    setOtp("")
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen)
        if (!isOpen) resetState()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">Change Email</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Change Email Address
          </DialogTitle>
          <DialogDescription>
            {step === "email"
              ? "Enter your new email address. We'll send a verification code."
              : "Enter the 6-digit code sent to your new email."}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentEmail">Current Email</Label>
              <Input id="currentEmail" value={currentEmail} disabled className="bg-muted" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newEmail">New Email</Label>
              <Input
                id="newEmail"
                type="email"
                placeholder="new@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <Button onClick={handleRequestOtp} disabled={isLoading || !newEmail} className="w-full">
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send Verification Code"
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground text-center">
              Code sent to: <span className="font-medium">{newEmail}</span>
            </p>
            <div className="flex justify-center">
              <InputOTP maxLength={6} value={otp} onChange={setOtp} disabled={isLoading}>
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
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("email")} disabled={isLoading} className="flex-1">
                Back
              </Button>
              <Button onClick={handleVerify} disabled={otp.length !== 6 || isLoading} className="flex-1">
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify & Change"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
