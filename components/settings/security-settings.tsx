"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Shield, Lock, Eye, EyeOff, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validations/auth"
import { changePassword, requestMfaOtp, verifyMfaSetup } from "@/app/actions/settings"

interface SecuritySettingsProps {
  isMfaEnabled: boolean
  userId: string
}

export function SecuritySettings({ isMfaEnabled, userId }: SecuritySettingsProps) {
  const router = useRouter()
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)
  const [mfaDialogOpen, setMfaDialogOpen] = useState(false)
  const [mfaStep, setMfaStep] = useState<"request" | "verify">("request")
  const [mfaOtp, setMfaOtp] = useState("")
  const [isMfaLoading, setIsMfaLoading] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  })

  async function onChangePassword(data: ChangePasswordInput) {
    setIsChangingPassword(true)
    try {
      const result = await changePassword(data)

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success("Password changed successfully")
      reset()
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsChangingPassword(false)
    }
  }

  async function handleMfaToggle() {
    if (isMfaEnabled) {
      // Disable MFA - show confirmation dialog
      setMfaDialogOpen(true)
      setMfaStep("request")
    } else {
      // Enable MFA - request OTP first
      setMfaDialogOpen(true)
      setMfaStep("request")
    }
  }

  async function handleRequestOtp() {
    setIsMfaLoading(true)
    try {
      const result = await requestMfaOtp(userId)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success("Verification code sent to your email")
      setMfaStep("verify")
    } catch {
      toast.error("Failed to send verification code")
    } finally {
      setIsMfaLoading(false)
    }
  }

  async function handleVerifyMfa() {
    if (mfaOtp.length !== 6) return

    setIsMfaLoading(true)
    try {
      const result = await verifyMfaSetup({
        userId,
        otp: mfaOtp,
        enable: !isMfaEnabled,
      })

      if (result.error) {
        toast.error(result.error)
        setMfaOtp("")
        return
      }

      toast.success(isMfaEnabled ? "MFA disabled" : "MFA enabled successfully")
      setMfaDialogOpen(false)
      setMfaOtp("")
      setMfaStep("request")
      router.refresh()
    } catch {
      toast.error("Verification failed")
    } finally {
      setIsMfaLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* MFA Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Two-Factor Authentication
          </CardTitle>
          <CardDescription>Add an extra layer of security to your account</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-medium">{isMfaEnabled ? "MFA is enabled" : "MFA is disabled"}</p>
              <p className="text-sm text-muted-foreground">
                {isMfaEnabled
                  ? "You'll need to enter a code for sensitive operations"
                  : "Enable MFA to secure transfers over €500"}
              </p>
            </div>
            <Switch checked={isMfaEnabled} onCheckedChange={handleMfaToggle} />
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Change Password
          </CardTitle>
          <CardDescription>Update your password regularly for better security</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onChangePassword)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showPasswords ? "text" : "password"}
                  disabled={isChangingPassword}
                  {...register("currentPassword")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowPasswords(!showPasswords)}
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              {errors.currentPassword && <p className="text-sm text-destructive">{errors.currentPassword.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type={showPasswords ? "text" : "password"}
                disabled={isChangingPassword}
                {...register("newPassword")}
              />
              {errors.newPassword && <p className="text-sm text-destructive">{errors.newPassword.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type={showPasswords ? "text" : "password"}
                disabled={isChangingPassword}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
            </div>

            <Button type="submit" disabled={isChangingPassword}>
              {isChangingPassword ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Changing...
                </>
              ) : (
                "Change Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active Sessions - Info only */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security Info
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Password hashing</span>
            <span>Argon2id</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Session security</span>
            <span>HttpOnly, Secure cookies</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Transfer protection</span>
            <span>OTP for amounts ≥ €500</span>
          </div>
        </CardContent>
      </Card>

      {/* MFA Dialog */}
      <Dialog open={mfaDialogOpen} onOpenChange={setMfaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isMfaEnabled ? "Disable" : "Enable"} Two-Factor Authentication</DialogTitle>
            <DialogDescription>
              {mfaStep === "request"
                ? "We'll send a verification code to your email to confirm this change."
                : "Enter the 6-digit code sent to your email."}
            </DialogDescription>
          </DialogHeader>

          {mfaStep === "request" ? (
            <Button onClick={handleRequestOtp} disabled={isMfaLoading}>
              {isMfaLoading ? (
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
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={mfaOtp} onChange={setMfaOtp} disabled={isMfaLoading}>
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
              <Button onClick={handleVerifyMfa} disabled={mfaOtp.length !== 6 || isMfaLoading} className="w-full">
                {isMfaLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify & Confirm"
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
