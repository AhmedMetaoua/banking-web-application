"use client"

import { useState } from "react"
import { Download, Loader2, FileSpreadsheet, FileText } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { exportTransactions } from "@/app/actions/transactions"

interface ExportTransactionsProps {
  filters?: {
    type?: string
    status?: string
    from?: string
    to?: string
  }
}

export function ExportTransactions({ filters }: ExportTransactionsProps) {
  const [isExporting, setIsExporting] = useState(false)

  async function handleExport(format: "csv" | "json") {
    setIsExporting(true)
    try {
      const result = await exportTransactions({ format, filters })

      if (result.error) {
        toast.error(result.error)
        return
      }

      // Create and download file
      const blob = new Blob([result.data!], {
        type: format === "csv" ? "text/csv" : "application/json",
      })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `transactions-${new Date().toISOString().split("T")[0]}.${format}`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success(`Transactions exported as ${format.toUpperCase()}`)
    } catch {
      toast.error("Failed to export transactions")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={isExporting}>
          {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleExport("csv")}>
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExport("json")}>
          <FileText className="mr-2 h-4 w-4" />
          Export as JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
