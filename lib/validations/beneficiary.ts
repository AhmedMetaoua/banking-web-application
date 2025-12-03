import { z } from "zod"

// IBAN validation regex (basic format check)
const ibanRegex = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{4,30}$/

// BIC/SWIFT validation regex
const bicRegex = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/

export const beneficiarySchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").max(255),
    bankName: z.string().max(255).optional(),
    accountNumber: z.string().max(34).optional(),
    iban: z.string().regex(ibanRegex, "Invalid IBAN format").optional().or(z.literal("")),
    bic: z.string().regex(bicRegex, "Invalid BIC/SWIFT format").optional().or(z.literal("")),
    beneficiaryType: z.enum(["same_bank", "national", "international"]),
  })
  .refine(
    (data) => {
      // For same_bank, account number is required
      if (data.beneficiaryType === "same_bank" && !data.accountNumber) {
        return false
      }
      // For international, IBAN and BIC are required
      if (data.beneficiaryType === "international" && (!data.iban || !data.bic)) {
        return false
      }
      // For national, either account number or IBAN is required
      if (data.beneficiaryType === "national" && !data.accountNumber && !data.iban) {
        return false
      }
      return true
    },
    {
      message: "Required fields missing for selected beneficiary type",
      path: ["beneficiaryType"],
    },
  )

export type BeneficiaryInput = z.infer<typeof beneficiarySchema>
