import { ArrowUpRight, ArrowDownLeft } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
  created_at: string
  beneficiary_name?: string
  direction?: string
  sender_name?: string
}

interface RecentTransactionsProps {
  transactions: Transaction[]
}

export function RecentTransactions({ transactions }: RecentTransactionsProps) {
  if (transactions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <p className="text-muted-foreground">No transactions yet</p>
          <p className="text-sm text-muted-foreground">Your recent transactions will appear here</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y divide-border">
          {transactions.map((transaction) => {
            const isOutgoing = transaction.direction === "outgoing"
            const amount = Number(transaction.amount)

            const displayName = isOutgoing
              ? transaction.beneficiary_name || transaction.description || "Transfer"
              : transaction.sender_name || "Received Transfer"

            return (
              <div key={transaction.id} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full",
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
                    <p className="font-medium">{displayName}</p>
                    <p className="text-sm text-muted-foreground">{formatDate(transaction.created_at)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn("font-semibold", isOutgoing ? "text-destructive" : "text-success")}>
                    {isOutgoing ? "-" : "+"}
                    {formatCurrency(amount, transaction.currency)}
                  </p>
                  <Badge variant={transaction.status === "completed" ? "default" : "secondary"} className="mt-1">
                    {transaction.status}
                  </Badge>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
