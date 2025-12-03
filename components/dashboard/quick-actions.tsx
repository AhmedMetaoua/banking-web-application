import Link from "next/link"
import { ArrowUpRight, ArrowDownLeft, UserPlus, History } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

const actions = [
  {
    name: "Send Money",
    description: "Transfer to beneficiary",
    href: "/transfers/new",
    icon: ArrowUpRight,
    color: "bg-primary/10 text-primary",
  },
  {
    name: "Request Money",
    description: "Request from contacts",
    href: "/transfers",
    icon: ArrowDownLeft,
    color: "bg-accent/10 text-accent",
  },
  {
    name: "Add Beneficiary",
    description: "Save a new recipient",
    href: "/beneficiaries/new",
    icon: UserPlus,
    color: "bg-success/10 text-success",
  },
  {
    name: "View History",
    description: "All transactions",
    href: "/transactions",
    icon: History,
    color: "bg-muted text-muted-foreground",
  },
]

export function QuickActions() {
  return (
    <Card>
      <CardContent className="grid gap-2 p-4">
        {actions.map((action) => (
          <Link
            key={action.name}
            href={action.href}
            className="flex items-center gap-4 rounded-lg p-3 transition-colors hover:bg-muted"
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${action.color}`}>
              <action.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="font-medium">{action.name}</p>
              <p className="text-sm text-muted-foreground">{action.description}</p>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
