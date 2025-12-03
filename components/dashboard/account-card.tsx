import { CreditCard } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { formatCurrency, formatAccountNumber } from "@/lib/utils/format"

interface AccountCardProps {
  accountNumber: string
  accountType: string
  balance: number
  currency: string
}

export function AccountCard({ accountNumber, accountType, balance, currency }: AccountCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="bg-gradient-to-br from-primary to-primary/80 p-5 text-primary-foreground">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm opacity-80 capitalize">{accountType} Account</p>
              <p className="mt-1 font-mono text-sm">{formatAccountNumber(accountNumber)}</p>
            </div>
            <CreditCard className="h-8 w-8 opacity-50" />
          </div>
          <div className="mt-6">
            <p className="text-sm opacity-80">Available Balance</p>
            <p className="mt-1 text-2xl font-bold">{formatCurrency(balance, currency)}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
