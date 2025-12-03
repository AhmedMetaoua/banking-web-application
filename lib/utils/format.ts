export function formatCurrency(amount: number, currency = "EUR"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d)
}

export function formatAccountNumber(accountNumber: string): string {
  // Format as XXXX XXXX XXXX XXXX
  return accountNumber.replace(/(.{4})/g, "$1 ").trim()
}

export function generateAccountNumber(): string {
  // Generate a 16-digit account number
  const prefix = "1000" // Bank identifier
  const random = Math.floor(Math.random() * 1000000000000)
    .toString()
    .padStart(12, "0")
  return prefix + random
}

export function generateIdempotencyKey(): string {
  return `txn_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
}
