import { z } from "zod"

export const transferSchema = z.object({
  beneficiaryId: z.string().uuid("Invalid beneficiary"),
  amount: z.number().positive("Amount must be positive").max(1000000, "Amount exceeds limit"),
  description: z.string().max(255).optional(),
  reference: z.string().max(255).optional(),
})

export const internalTransferSchema = z.object({
  toAccountNumber: z.string().min(1, "Account number is required"),
  amount: z.number().positive("Amount must be positive").max(1000000, "Amount exceeds limit"),
  description: z.string().max(255).optional(),
})

export type TransferInput = z.infer<typeof transferSchema>
export type InternalTransferInput = z.infer<typeof internalTransferSchema>
