"use server"

import { sql } from "@/lib/db"
import { getSession } from "@/lib/security/session"

export async function getNotifications() {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    const notifications = await sql`
      SELECT id, title, message, type, is_read, created_at
      FROM notifications
      WHERE user_id = ${user.id}::uuid
      ORDER BY created_at DESC
      LIMIT 20
    `

    return { notifications }
  } catch (error) {
    console.error("Get notifications error:", error)
    return { notifications: [] }
  }
}

export async function markNotificationAsRead(notificationId: string) {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    await sql`
      UPDATE notifications
      SET is_read = true
      WHERE id = ${notificationId}::uuid AND user_id = ${user.id}::uuid
    `

    return { success: true }
  } catch (error) {
    console.error("Mark notification as read error:", error)
    return { error: "Failed to mark notification as read" }
  }
}

export async function markAllNotificationsAsRead() {
  try {
    const user = await getSession()
    if (!user) {
      return { error: "Unauthorized" }
    }

    await sql`
      UPDATE notifications
      SET is_read = true
      WHERE user_id = ${user.id}::uuid AND is_read = false
    `

    return { success: true }
  } catch (error) {
    console.error("Mark all notifications as read error:", error)
    return { error: "Failed to mark notifications as read" }
  }
}

export async function createNotification(input: {
  userId: string
  title: string
  message: string
  type: string
  relatedEntityType?: string
  relatedEntityId?: string
}) {
  try {
    await sql`
      INSERT INTO notifications (user_id, title, message, type, related_entity_type, related_entity_id)
      VALUES (
        ${input.userId}::uuid, 
        ${input.title}, 
        ${input.message}, 
        ${input.type},
        ${input.relatedEntityType || null},
        ${input.relatedEntityId || null}
      )
    `

    return { success: true }
  } catch (error) {
    console.error("Create notification error:", error)
    return { error: "Failed to create notification" }
  }
}
