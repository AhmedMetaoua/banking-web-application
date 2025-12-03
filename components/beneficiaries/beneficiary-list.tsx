"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2, Send, Building2, Globe, Landmark } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { deleteBeneficiary } from "@/app/actions/beneficiaries"

interface Beneficiary {
  id: string
  name: string
  bank_name?: string
  account_number?: string
  iban?: string
  bic?: string
  beneficiary_type: string
  created_at: string
}

interface BeneficiaryListProps {
  beneficiaries: Beneficiary[]
}

const typeConfig = {
  same_bank: { label: "Same Bank", icon: Building2, color: "bg-primary/10 text-primary" },
  national: { label: "National", icon: Landmark, color: "bg-accent/10 text-accent" },
  international: { label: "International", icon: Globe, color: "bg-green-500/10 text-green-500" },
}

function formatAccountNumber(accountNumber: string): string {
  // Remove any existing spaces and format with space every 4 characters
  const cleaned = accountNumber.replace(/\s/g, "")
  return cleaned.replace(/(.{4})/g, "$1 ").trim()
}

function formatIBAN(iban: string): string {
  const cleaned = iban.replace(/\s/g, "")
  return cleaned.replace(/(.{4})/g, "$1 ").trim()
}

export function BeneficiaryList({ beneficiaries }: BeneficiaryListProps) {
  const router = useRouter()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!deleteId) return

    setIsDeleting(true)
    try {
      const result = await deleteBeneficiary(deleteId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Beneficiary deleted successfully")
        router.refresh()
      }
    } catch {
      toast.error("Failed to delete beneficiary")
    } finally {
      setIsDeleting(false)
      setDeleteId(null)
    }
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {beneficiaries.map((beneficiary) => {
          const config = typeConfig[beneficiary.beneficiary_type as keyof typeof typeConfig]
          const Icon = config?.icon || Building2

          return (
            <Card key={beneficiary.id} className="group relative">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full ${config?.color || "bg-muted"}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold">{beneficiary.name}</p>
                      <Badge variant="secondary" className="mt-1">
                        {config?.label || beneficiary.beneficiary_type}
                      </Badge>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Actions</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/transfers/new?beneficiary=${beneficiary.id}`}>
                          <Send className="mr-2 h-4 w-4" />
                          Send Money
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/beneficiaries/${beneficiary.id}/edit`}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setDeleteId(beneficiary.id)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="mt-4 space-y-2 text-sm">
                  {beneficiary.bank_name && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bank</span>
                      <span className="font-medium">{beneficiary.bank_name}</span>
                    </div>
                  )}
                  {beneficiary.account_number && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Account</span>
                      <span className="font-mono text-xs">{formatAccountNumber(beneficiary.account_number)}</span>
                    </div>
                  )}
                  {beneficiary.iban && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">IBAN</span>
                      <span className="font-mono text-xs truncate max-w-[180px]">{formatIBAN(beneficiary.iban)}</span>
                    </div>
                  )}
                  {beneficiary.bic && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">BIC</span>
                      <span className="font-mono text-xs">{beneficiary.bic}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Beneficiary</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this beneficiary? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
