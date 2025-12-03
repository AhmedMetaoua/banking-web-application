"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { beneficiarySchema, type BeneficiaryInput } from "@/lib/validations/beneficiary"
import { createBeneficiary, updateBeneficiary } from "@/app/actions/beneficiaries"

function formatAccountNumber(value: string): string {
  // Remove all non-digits
  const digits = value.replace(/\D/g, "")
  // Add space every 4 digits
  return digits.replace(/(.{4})/g, "$1 ").trim()
}

function unformatAccountNumber(value: string): string {
  return value.replace(/\s/g, "")
}

interface BeneficiaryFormProps {
  beneficiary?: {
    id: string
    name: string
    bankName?: string
    accountNumber?: string
    iban?: string
    bic?: string
    beneficiaryType: string
  }
}

export function BeneficiaryForm({ beneficiary }: BeneficiaryFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [formattedAccountNumber, setFormattedAccountNumber] = useState(
    beneficiary?.accountNumber ? formatAccountNumber(beneficiary.accountNumber) : "",
  )
  const isEditing = !!beneficiary

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<BeneficiaryInput>({
    resolver: zodResolver(beneficiarySchema),
    defaultValues: {
      name: beneficiary?.name || "",
      bankName: beneficiary?.bankName || "",
      accountNumber: beneficiary?.accountNumber || "",
      iban: beneficiary?.iban || "",
      bic: beneficiary?.bic || "",
      beneficiaryType: (beneficiary?.beneficiaryType as BeneficiaryInput["beneficiaryType"]) || "same_bank",
    },
  })

  const beneficiaryType = watch("beneficiaryType")

  function handleAccountNumberChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawValue = e.target.value
    const unformatted = unformatAccountNumber(rawValue)
    // Limit to 16 digits
    const limited = unformatted.slice(0, 16)
    const formatted = formatAccountNumber(limited)
    setFormattedAccountNumber(formatted)
    setValue("accountNumber", limited)
  }

  async function onSubmit(data: BeneficiaryInput) {
    setIsLoading(true)
    try {
      const result = isEditing ? await updateBeneficiary(beneficiary.id, data) : await createBeneficiary(data)

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success(isEditing ? "Beneficiary updated" : "Beneficiary added")

      if (!isEditing) {
        reset({
          name: "",
          bankName: "",
          accountNumber: "",
          iban: "",
          bic: "",
          beneficiaryType: "same_bank",
        })
        setFormattedAccountNumber("")
      }

      router.push("/beneficiaries")
      router.refresh()
    } catch {
      toast.error("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Beneficiary Type */}
      <div className="space-y-2">
        <Label htmlFor="beneficiaryType">Transfer Type</Label>
        <Select
          value={beneficiaryType}
          onValueChange={(value) => setValue("beneficiaryType", value as BeneficiaryInput["beneficiaryType"])}
          disabled={isLoading}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select transfer type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="same_bank">Same Bank Transfer</SelectItem>
            <SelectItem value="national">National Transfer</SelectItem>
            <SelectItem value="international">International Transfer (SEPA)</SelectItem>
          </SelectContent>
        </Select>
        {errors.beneficiaryType && <p className="text-sm text-destructive">{errors.beneficiaryType.message}</p>}
      </div>

      {/* Name */}
      <div className="space-y-2">
        <Label htmlFor="name">Beneficiary Name</Label>
        <Input id="name" placeholder="John Doe" disabled={isLoading} {...register("name")} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      {/* Bank Name (optional for all types) */}
      <div className="space-y-2">
        <Label htmlFor="bankName">Bank Name (Optional)</Label>
        <Input id="bankName" placeholder="Bank Name" disabled={isLoading} {...register("bankName")} />
        {errors.bankName && <p className="text-sm text-destructive">{errors.bankName.message}</p>}
      </div>

      {/* Account Number (for same_bank and national) - with formatting */}
      {(beneficiaryType === "same_bank" || beneficiaryType === "national") && (
        <div className="space-y-2">
          <Label htmlFor="accountNumber">Account Number {beneficiaryType === "same_bank" && "*"}</Label>
          <Input
            id="accountNumber"
            placeholder="1234 5678 9012 3456"
            disabled={isLoading}
            value={formattedAccountNumber}
            onChange={handleAccountNumberChange}
          />
          <p className="text-xs text-muted-foreground">Enter 16-digit account number</p>
          {errors.accountNumber && <p className="text-sm text-destructive">{errors.accountNumber.message}</p>}
        </div>
      )}

      {/* IBAN (for national and international) */}
      {(beneficiaryType === "national" || beneficiaryType === "international") && (
        <div className="space-y-2">
          <Label htmlFor="iban">IBAN {beneficiaryType === "international" && "*"}</Label>
          <Input
            id="iban"
            placeholder="FR7630006000011234567890189"
            className="uppercase"
            disabled={isLoading}
            {...register("iban", {
              setValueAs: (v) => v?.toUpperCase(),
            })}
          />
          <p className="text-xs text-muted-foreground">Enter the full IBAN including country code</p>
          {errors.iban && <p className="text-sm text-destructive">{errors.iban.message}</p>}
        </div>
      )}

      {/* BIC (for international) */}
      {beneficiaryType === "international" && (
        <div className="space-y-2">
          <Label htmlFor="bic">BIC / SWIFT Code *</Label>
          <Input
            id="bic"
            placeholder="BNPAFRPP"
            className="uppercase"
            disabled={isLoading}
            {...register("bic", {
              setValueAs: (v) => v?.toUpperCase(),
            })}
          />
          <p className="text-xs text-muted-foreground">8 or 11 character bank identifier code</p>
          {errors.bic && <p className="text-sm text-destructive">{errors.bic.message}</p>}
        </div>
      )}

      {/* Submit */}
      <div className="flex gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          className="flex-1 bg-transparent"
          onClick={() => router.back()}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {isEditing ? "Updating..." : "Adding..."}
            </>
          ) : isEditing ? (
            "Update Beneficiary"
          ) : (
            "Add Beneficiary"
          )}
        </Button>
      </div>
    </form>
  )
}
