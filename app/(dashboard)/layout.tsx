import type React from "react"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/security/session"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { DashboardHeader } from "@/components/dashboard/header"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

  return (
    <div className="flex min-h-screen bg-muted/30">
      <DashboardSidebar user={user} />
      <div className="flex flex-1 flex-col lg:pl-64">
        <DashboardHeader user={user} />
        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
