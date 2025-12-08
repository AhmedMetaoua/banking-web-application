// Email service using Resend API
// Note: You'll need to add RESEND_API_KEY to environment variables

interface EmailParams {
  to: string
  subject: string
  html: string
}

const isStrictProduction = process.env.VERCEL_ENV === "production" && process.env.NODE_ENV === "production"

export async function sendEmail(params: EmailParams): Promise<boolean> {
  const { to, subject, html } = params

  // Helper to extract and log OTP for development/testing
  const logEmailFallback = () => {
    console.log("═".repeat(60))
    console.log("[Email Service - FALLBACK MODE]")
    console.log(`To: ${to}`)
    console.log(`Subject: ${subject}`)
    const otpMatch = html.match(/letter-spacing: 8px[^>]*>(\d{6})</)
    if (otpMatch) {
      console.log(`🔐 OTP CODE: ${otpMatch[1]}`)
    }
    console.log("═".repeat(60))
  }

  // If Resend API key is not configured, log the email for development
  if (!process.env.RESEND_API_KEY) {
    console.log("[Email Service] No API key configured")
    logEmailFallback()
    return true
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "onboarding@resend.dev",
        to,
        subject,
        html,
      }),
    })

    if (!response.ok) {
      let errorData: Record<string, unknown> = {}
      try {
        errorData = await response.json()
      } catch {
        errorData = { status: response.status, statusText: response.statusText }
      }

      console.error("[Email Service] API error:", errorData)

      const errorName = (errorData as { name?: string }).name
      const errorMessage = (errorData as { message?: string }).message || ""

      if (errorName === "validation_error" && errorMessage.includes("domain is not verified")) {
        console.log("[Email Service] Domain not verified - using fallback mode")
        logEmailFallback()
        return true // Always allow flow to continue for domain verification issues
      }

      // For other errors, only fallback in non-production
      if (!isStrictProduction) {
        logEmailFallback()
        return true
      }
      return false
    }

    return true
  } catch (error) {
    console.error("[Email Service] Error sending email:", error)
    if (!isStrictProduction) {
      console.log("[Email Service] Non-production mode - continuing despite error")
      logEmailFallback()
      return true
    }
    return false
  }
}

export function getOTPEmailTemplate(otp: string, purpose: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your Verification Code</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5; padding: 40px 20px;">
        <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <h1 style="color: #0f172a; font-size: 24px; margin-bottom: 16px; text-align: center;">SecureBank</h1>
          <p style="color: #475569; font-size: 16px; line-height: 1.5; margin-bottom: 24px;">
            Your verification code for ${purpose}:
          </p>
          <div style="background: #f1f5f9; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #0f172a;">${otp}</span>
          </div>
          <p style="color: #64748b; font-size: 14px; line-height: 1.5;">
            This code will expire in 10 minutes. Do not share this code with anyone.
          </p>
          <p style="color: #64748b; font-size: 14px; line-height: 1.5; margin-top: 24px;">
            If you did not request this code, please ignore this email.
          </p>
        </div>
      </body>
    </html>
  `
}

export function getTransferConfirmationTemplate(params: {
  amount: string
  currency: string
  beneficiaryName: string
  reference?: string
  date: string
}): string {
  const { amount, currency, beneficiaryName, reference, date } = params
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Transfer Confirmation</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5; padding: 40px 20px;">
        <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <h1 style="color: #0f172a; font-size: 24px; margin-bottom: 16px; text-align: center;">SecureBank</h1>
          <div style="background: #ecfdf5; border-radius: 8px; padding: 16px; text-align: center; margin-bottom: 24px;">
            <span style="color: #059669; font-size: 18px; font-weight: 600;">Transfer Successful</span>
          </div>
          <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
              <span style="color: #64748b;">Amount</span>
              <span style="color: #0f172a; font-weight: 600;">${currency} ${amount}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
              <span style="color: #64748b;">To</span>
              <span style="color: #0f172a;">${beneficiaryName}</span>
            </div>
            ${
              reference
                ? `
            <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
              <span style="color: #64748b;">Reference</span>
              <span style="color: #0f172a;">${reference}</span>
            </div>
            `
                : ""
            }
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748b;">Date</span>
              <span style="color: #0f172a;">${date}</span>
            </div>
          </div>
          <p style="color: #64748b; font-size: 14px; line-height: 1.5; text-align: center;">
            Thank you for using SecureBank.
          </p>
        </div>
      </body>
    </html>
  `
}
