// Email service using Brevo API (formerly Sendinblue)
// You'll need to add BREVO_API_KEY to environment variables
// Get your API key from: https://app.brevo.com/settings/keys/api
// Verify your sender email at: https://app.brevo.com/senders/list

interface EmailParams {
  to: string
  subject: string
  html: string
  toName?: string
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  const { to, subject, html, toName } = params

  if (!process.env.BREVO_API_KEY) {
    console.error("[Email Service] BREVO_API_KEY not configured")
    return false
  }

  const senderEmail = process.env.EMAIL_FROM || "noreply@securebank.com"
  const senderName = process.env.EMAIL_FROM_NAME || "SecureBank"

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: to,
            name: toName || to,
          },
        ],
        subject,
        htmlContent: html,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("[Email Service] Failed to send email:", response.status)
      return false
    }

    return true
  } catch (error) {
    console.error("[Email Service] Error sending email")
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
