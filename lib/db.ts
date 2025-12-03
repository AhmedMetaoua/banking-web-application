import { neon } from "@neondatabase/serverless"

// Create a reusable SQL client for Neon
export const sql = neon(process.env.DATABASE_URL!)

// Helper function for transactions
export async function withTransaction<T>(callback: (sql: ReturnType<typeof neon>) => Promise<T>): Promise<T> {
  const client = neon(process.env.DATABASE_URL!)
  try {
    await client`BEGIN`
    const result = await callback(client)
    await client`COMMIT`
    return result
  } catch (error) {
    await client`ROLLBACK`
    throw error
  }
}
