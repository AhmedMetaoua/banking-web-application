import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/security/session"
import { sql } from "@/lib/db"
import { ProfileSettings } from "@/components/settings/profile-settings"
import { SecuritySettings } from "@/components/settings/security-settings"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export const metadata: Metadata = {
  title: "Settings - SecureBank",
  description: "Manage your account settings",
}

export default async function SettingsPage() {
  const user = await getSession()

  if (!user) {
    redirect("/auth/login")
  }

  // Get full user details
  const users = await sql`
    SELECT id, email, name, phone, is_mfa_enabled, is_email_verified, created_at
    FROM users
    WHERE id = ${user.id}::uuid
  `

  if (users.length === 0) {
    redirect("/auth/login")
  }

  const userDetails = users[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your account and security preferences</p>
      </div>

      {/* Settings Tabs */}
      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <ProfileSettings
            user={{
              id: userDetails.id,
              name: userDetails.name,
              email: userDetails.email,
              phone: userDetails.phone,
              isEmailVerified: userDetails.is_email_verified,
              createdAt: userDetails.created_at,
            }}
          />
        </TabsContent>

        <TabsContent value="security">
          <SecuritySettings isMfaEnabled={userDetails.is_mfa_enabled} userId={userDetails.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
