"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { ArrowUpRight, ArrowDownLeft, ChevronLeft, ChevronRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

interface Transaction {
  id: string
  amount: number
  currency: string
  transaction_type: string
  status: string
  description?: string
  reference?: string
  fee: number
  created_at: string
  completed_at?: string
  beneficiary_name?: string
  beneficiary_bank?: string
}

interface TransactionHistoryProps {
  transactions: Transaction[]
  currentPage: number
  totalPages: number
  total: number
}

const typeLabels: Record<string, string> = {
  transfer_internal: "Internal Transfer",
  transfer_national: "National Transfer",
  transfer_international: "International Transfer",
  deposit: "Deposit",
  withdrawal: "Withdrawal",
}

const statusVariants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  completed: "default",
  pending: "secondary",
  failed: "destructive",
  cancelled: "outline",
}

export function TransactionHistory({ transactions, currentPage, totalPages, total }: TransactionHistoryProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function goToPage(page: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("page", page.toString())
    router.push(`/transactions?${params.toString()}`)
  }

  if (transactions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16">
          <p className="text-muted-foreground">No transactions found</p>
          <p className="text-sm text-muted-foreground">Try adjusting your filters or make a transfer</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Results count */}
      <p className="text-sm text-muted-foreground">
        Showing {(currentPage - 1) * 10 + 1}-{Math.min(currentPage * 10, total)} of {total} transactions
      </p>

      {/* Transaction List */}
      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {transactions.map((transaction) => {
            const isOutgoing =
              transaction.transaction_type.includes("transfer") || transaction.transaction_type === "withdrawal"
            const amount = Number(transaction.amount)
            const fee = Number(transaction.fee)

            return (
              <div key={transaction.id} className="flex items-center justify-between p-4 hover:bg-muted/50">
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full shrink-0",
                      isOutgoing ? "bg-destructive/10" : "bg-success/10",
                    )}
                  >
                    {isOutgoing ? (
                      <ArrowUpRight className="h-5 w-5 text-destructive" />
                    ) : (
                      <ArrowDownLeft className="h-5 w-5 text-success" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">
                      {transaction.beneficiary_name ||
                        transaction.description ||
                        typeLabels[transaction.transaction_type]}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm text-muted-foreground">{formatDate(transaction.created_at)}</span>
                      {transaction.reference && (
                        <>
                          <span className="text-muted-foreground">•</span>
                          <span className="text-sm text-muted-foreground">Ref: {transaction.reference}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn("font-semibold", isOutgoing ? "text-destructive" : "text-success")}>
                    {isOutgoing ? "-" : "+"}
                    {formatCurrency(amount, transaction.currency)}
                  </p>
                  {fee > 0 && (
                    <p className="text-xs text-muted-foreground">Fee: {formatCurrency(fee, transaction.currency)}</p>
                  )}
                  <Badge variant={statusVariants[transaction.status] || "secondary"} className="mt-1">
                    {transaction.status}
                  </Badge>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1}>
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let page: number
              if (totalPages <= 5) {
                page = i + 1
              } else if (currentPage <= 3) {
                page = i + 1
              } else if (currentPage >= totalPages - 2) {
                page = totalPages - 4 + i
              } else {
                page = currentPage - 2 + i
              }

              return (
                <Button
                  key={page}
                  variant={currentPage === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => goToPage(page)}
                  className="w-9"
                >
                  {page}
                </Button>
              )
            })}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
