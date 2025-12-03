"use client"

import type React from "react"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
  direction?: string
  sender_name?: string
  sender_account_number?: string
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

const statusConfig: Record<
  string,
  { variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType; label: string }
> = {
  completed: { variant: "default", icon: CheckCircle2, label: "Completed" },
  pending: { variant: "secondary", icon: Clock, label: "Pending" },
  failed: { variant: "destructive", icon: XCircle, label: "Failed" },
  cancelled: { variant: "outline", icon: AlertCircle, label: "Cancelled" },
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function TransactionHistory({ transactions, currentPage, totalPages, total }: TransactionHistoryProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null)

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
            const isOutgoing = transaction.direction === "outgoing"
            const amount = Number(transaction.amount)
            const fee = Number(transaction.fee)
            const statusInfo = statusConfig[transaction.status] || statusConfig.pending

            return (
              <div
                key={transaction.id}
                className="flex items-center justify-between p-4 hover:bg-muted/50 cursor-pointer transition-colors"
                onClick={() => setSelectedTransaction(transaction)}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full shrink-0",
                      isOutgoing ? "bg-destructive/10" : "bg-green-500/10",
                    )}
                  >
                    {isOutgoing ? (
                      <ArrowUpRight className="h-5 w-5 text-destructive" />
                    ) : (
                      <ArrowDownLeft className="h-5 w-5 text-green-500" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">
                      {isOutgoing
                        ? transaction.beneficiary_name ||
                          transaction.description ||
                          typeLabels[transaction.transaction_type]
                        : transaction.sender_name || "Incoming Transfer"}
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
                  <p className={cn("font-semibold", isOutgoing ? "text-destructive" : "text-green-500")}>
                    {isOutgoing ? "-" : "+"}
                    {formatCurrency(amount, transaction.currency)}
                  </p>
                  {fee > 0 && isOutgoing && (
                    <p className="text-xs text-muted-foreground">Fee: {formatCurrency(fee, transaction.currency)}</p>
                  )}
                  <Badge variant={statusInfo.variant} className="mt-1">
                    {statusInfo.label}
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

      <Dialog open={!!selectedTransaction} onOpenChange={() => setSelectedTransaction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transaction Details</DialogTitle>
          </DialogHeader>
          {selectedTransaction && (
            <div className="space-y-4">
              {/* Amount */}
              <div className="flex items-center justify-center py-4">
                <div
                  className={cn(
                    "flex h-16 w-16 items-center justify-center rounded-full",
                    selectedTransaction.direction === "outgoing" ? "bg-destructive/10" : "bg-green-500/10",
                  )}
                >
                  {selectedTransaction.direction === "outgoing" ? (
                    <ArrowUpRight className="h-8 w-8 text-destructive" />
                  ) : (
                    <ArrowDownLeft className="h-8 w-8 text-green-500" />
                  )}
                </div>
              </div>
              <p
                className={cn(
                  "text-center text-3xl font-bold",
                  selectedTransaction.direction === "outgoing" ? "text-destructive" : "text-green-500",
                )}
              >
                {selectedTransaction.direction === "outgoing" ? "-" : "+"}
                {formatCurrency(Number(selectedTransaction.amount), selectedTransaction.currency)}
              </p>

              {/* Status */}
              <div className="flex justify-center">
                <Badge variant={statusConfig[selectedTransaction.status]?.variant || "secondary"} className="text-sm">
                  {statusConfig[selectedTransaction.status]?.label || selectedTransaction.status}
                </Badge>
              </div>

              {/* Details */}
              <div className="space-y-3 rounded-lg bg-muted/50 p-4">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Type</span>
                  <span className="text-sm font-medium">
                    {typeLabels[selectedTransaction.transaction_type] || selectedTransaction.transaction_type}
                  </span>
                </div>

                {selectedTransaction.direction === "outgoing" && selectedTransaction.beneficiary_name && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Recipient</span>
                    <span className="text-sm font-medium">{selectedTransaction.beneficiary_name}</span>
                  </div>
                )}

                {selectedTransaction.direction === "incoming" && selectedTransaction.sender_name && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Sender</span>
                    <span className="text-sm font-medium">{selectedTransaction.sender_name}</span>
                  </div>
                )}

                {selectedTransaction.beneficiary_bank && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Bank</span>
                    <span className="text-sm font-medium">{selectedTransaction.beneficiary_bank}</span>
                  </div>
                )}

                {selectedTransaction.description && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Description</span>
                    <span className="text-sm font-medium text-right max-w-[60%]">
                      {selectedTransaction.description}
                    </span>
                  </div>
                )}

                {selectedTransaction.reference && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Reference</span>
                    <span className="text-sm font-mono">{selectedTransaction.reference}</span>
                  </div>
                )}

                {Number(selectedTransaction.fee) > 0 && selectedTransaction.direction === "outgoing" && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Fee</span>
                    <span className="text-sm font-medium">
                      {formatCurrency(Number(selectedTransaction.fee), selectedTransaction.currency)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Date & Time</span>
                  <span className="text-sm font-medium">{formatDateTime(selectedTransaction.created_at)}</span>
                </div>

                {selectedTransaction.completed_at && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Completed</span>
                    <span className="text-sm font-medium">{formatDateTime(selectedTransaction.completed_at)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Transaction ID</span>
                  <span className="text-sm font-mono text-xs">{selectedTransaction.id.slice(0, 8)}...</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
