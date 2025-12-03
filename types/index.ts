export interface User {
  id: string
  email: string
  name: string
  phone?: string
  isEmailVerified: boolean
  isMfaEnabled: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Account {
  id: string
  userId: string
  accountNumber: string
  accountType: "checking" | "savings"
  balance: number
  currency: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Beneficiary {
  id: string
  userId: string
  name: string
  bankName?: string
  accountNumber?: string
  iban?: string
  bic?: string
  beneficiaryType: "same_bank" | "national" | "international"
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Transaction {
  id: string
  idempotencyKey?: string
  fromAccountId?: string
  toAccountId?: string
  beneficiaryId?: string
  amount: number
  currency: string
  transactionType: "transfer_internal" | "transfer_national" | "transfer_international" | "deposit" | "withdrawal"
  status: "pending" | "completed" | "failed" | "cancelled"
  description?: string
  reference?: string
  fee: number
  createdAt: Date
  completedAt?: Date
  // Joined fields
  beneficiaryName?: string
}

export interface AuditLog {
  id: string
  userId?: string
  action: string
  entityType?: string
  entityId?: string
  ipAddress?: string
  userAgent?: string
  details?: Record<string, unknown>
  createdAt: Date
}
