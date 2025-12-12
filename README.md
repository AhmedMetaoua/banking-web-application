# SecureBank - Secure Banking Web Application

A full-stack, production-ready banking web application built with modern technologies and enterprise-grade security measures.

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Security Architecture](#security-architecture)
- [Features](#features)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Schema](#database-schema)
- [API Security](#api-security)
- [Deployment](#deployment)

---

## Overview

SecureBank is a comprehensive banking application that demonstrates best practices in web security, authentication, and financial transaction handling. The application prioritizes security at every layer while maintaining a seamless user experience.

---

## Tech Stack

| Category | Technology |
|----------|------------|
| Framework | Next.js 16 (App Router, Server Actions) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | Neon PostgreSQL (Serverless) |
| Email Service | Brevo (Sendinblue) |
| Validation | Zod |
| UI Components | shadcn/ui |
| Deployment | Vercel |

---

## Security Architecture

### 1. Authentication Security

#### Password Hashing with bcrypt
All user passwords are hashed using bcrypt with a cost factor of 12, making brute-force attacks computationally infeasible.

\`\`\`typescript
// lib/security/password.ts
import bcrypt from "bcryptjs"

const SALT_ROUNDS = 12

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}
\`\`\`

#### Multi-Factor Authentication (MFA)
- Email-based OTP verification for sensitive operations
- 6-digit codes with 10-minute expiration
- Maximum 3 verification attempts per code
- Automatic code invalidation after successful use

#### Session Management
- Secure session tokens generated using Web Crypto API
- SHA-256 token hashing before database storage
- HTTP-only, Secure, SameSite=Strict cookies
- 7-day session expiration with automatic cleanup

\`\`\`typescript
// Session cookie configuration
cookies().set("session_token", sessionToken, {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  maxAge: 60 * 60 * 24 * 7, // 7 days
  path: "/",
})
\`\`\`

#### Account Lockout Protection
- Accounts locked after 5 failed login attempts
- 15-minute lockout period
- Failed attempt counter reset on successful login

---

### 2. Rate Limiting

IP-based rate limiting protects against brute-force and DDoS attacks:

| Endpoint | Limit | Window |
|----------|-------|--------|
| Login | 10 requests | 15 minutes |
| OTP Verification | 10 requests | 15 minutes |
| OTP Resend | 5 requests | 15 minutes |
| Transfer | 20 requests | 15 minutes |
| Password Reset | 5 requests | 15 minutes |

\`\`\`typescript
// lib/security/rate-limit.ts
const rateLimits: Record<string, RateLimitConfig> = {
  "/api/auth/login": { maxRequests: 10, windowMs: 15 * 60 * 1000 },
  "/api/auth/otp-verify": { maxRequests: 10, windowMs: 15 * 60 * 1000 },
  "/api/transfer": { maxRequests: 20, windowMs: 15 * 60 * 1000 },
}
\`\`\`

---

### 3. Input Validation

All user inputs are validated on both client and server using Zod schemas:

\`\`\`typescript
// lib/validations/auth.ts
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

// lib/validations/transfer.ts
export const transferSchema = z.object({
  fromAccountId: z.string().uuid(),
  beneficiaryId: z.string().uuid(),
  amount: z.number().positive().max(1000000),
  description: z.string().max(255).optional(),
})
\`\`\`

**Validation Coverage:**
- Email format validation
- Password strength requirements (min 8 chars, uppercase, lowercase, number)
- IBAN/BIC format validation for international transfers
- Amount range validation
- SQL injection prevention (parameterized queries via Neon)

---

### 4. Transaction Security

#### OTP Verification for All Transfers
Every financial transaction requires email-based OTP verification:

\`\`\`typescript
// All transfers require OTP verification
if (!otpCode) {
  return { success: false, error: "Verification code is required" }
}

const isValidOTP = await verifyOTP(user.id, otpCode, "transfer")
if (!isValidOTP) {
  return { success: false, error: "Invalid or expired verification code" }
}
\`\`\`

#### Idempotency Keys
Prevents duplicate transactions from network issues or double-clicks:

\`\`\`typescript
// Check for duplicate transaction
const existingTransaction = await sql`
  SELECT id FROM transactions 
  WHERE idempotency_key = ${idempotencyKey}
`

if (existingTransaction.length > 0) {
  return { success: false, error: "Transaction already processed" }
}
\`\`\`

#### Atomic Database Operations
All balance updates use database transactions to ensure consistency:

\`\`\`typescript
// Atomic balance update with row-level locking
await sql`
  UPDATE accounts 
  SET balance = balance - ${totalAmount}, updated_at = NOW()
  WHERE id = ${fromAccountId} AND balance >= ${totalAmount}
`
\`\`\`

#### Balance Verification
- Pre-transaction balance check
- Insufficient funds rejection
- Real-time balance updates

---

### 5. Audit Logging

Comprehensive logging of all security-sensitive operations:

\`\`\`typescript
// lib/security/audit.ts
export async function logAuditEvent(
  userId: string,
  action: AuditAction,
  details: Record<string, unknown>,
  ipAddress?: string
): Promise<void> {
  await sql`
    INSERT INTO audit_logs (user_id, action, details, ip_address, created_at)
    VALUES (${userId}, ${action}, ${JSON.stringify(details)}, ${ipAddress}, NOW())
  `
}
\`\`\`

**Logged Events:**
- Login attempts (success/failure)
- Password changes
- MFA enable/disable
- Beneficiary CRUD operations
- All financial transactions
- Profile updates
- Session creation/destruction

---

### 6. Security Headers

The application implements security headers via Next.js middleware:

\`\`\`typescript
// middleware.ts
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}
\`\`\`

---

### 7. Data Protection

#### Sensitive Data Handling
- Passwords never stored in plain text
- Session tokens hashed before storage
- OTP codes hashed in database
- No sensitive data in URL parameters
- Secure cookie transmission only

#### Database Security
- Parameterized queries prevent SQL injection
- Connection pooling via Neon serverless
- SSL/TLS encrypted connections
- Soft delete for beneficiaries (data recovery)

---

## Features

### Authentication
- User registration with email verification
- Secure login with MFA support
- Password reset via email
- Session management with secure cookies

### Dashboard
- Account balance overview
- Recent transactions display
- Quick action shortcuts
- Real-time notifications

### Beneficiary Management
- Add/Edit/Delete beneficiaries
- Support for same-bank, national, and international transfers
- IBAN/BIC validation
- Formatted account number display

### Transfers
- Internal and external transfers
- OTP verification for all transactions
- Transaction fee calculation
- Email confirmation receipts

### Transaction History
- Paginated transaction list
- Filter by date, type, amount
- Export to CSV/JSON
- Detailed transaction view

### Notifications
- Real-time money received alerts
- In-app notification center
- Mark as read functionality

---

## Project Structure

\`\`\`
/app
  /auth
    /login
    /register
    /verify-otp
    /forgot-password
    /reset-password
  /(dashboard)
    /dashboard
    /beneficiaries
    /transfers
    /transactions
    /settings
  /actions
    auth.ts
    beneficiaries.ts
    transfers.ts
    transactions.ts
    notifications.ts
    settings.ts

/components
  /auth
  /dashboard
  /beneficiaries
  /transfers
  /transactions
  /settings
  /ui

/lib
  /security
    password.ts
    otp.ts
    rate-limit.ts
    session.ts
    audit.ts
  /validations
    auth.ts
    beneficiary.ts
    transfer.ts
    profile.ts
  /types
  db.ts
  email.tsx

/scripts
  001-create-banking-schema.sql
  002-add-notifications-table.sql
\`\`\`

---

## Getting Started

### Prerequisites
- Node.js 18+
- pnpm (recommended) or npm
- Neon PostgreSQL database
- Brevo account for emails

### Installation

\`\`\`bash
# Clone the repository
git clone https://github.com/your-repo/banking-web-application.git

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env.local

# Run database migrations
# Execute SQL scripts in /scripts folder in order

# Start development server
pnpm dev
\`\`\`

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `BREVO_API_KEY` | Brevo API key for sending emails |
| `EMAIL_FROM` | Verified sender email address |
| `EMAIL_FROM_NAME` | Sender display name |

---

## Database Schema

### Core Tables

- **users** - User accounts and authentication data
- **accounts** - Bank accounts with balances
- **beneficiaries** - Saved transfer recipients
- **transactions** - Transaction history
- **otp_tokens** - One-time password tokens
- **sessions** - User sessions
- **audit_logs** - Security audit trail
- **rate_limits** - Rate limiting data
- **notifications** - User notifications

---

## API Security

All API routes and Server Actions implement:

1. **Authentication Check** - Verify valid session
2. **Rate Limiting** - Prevent abuse
3. **Input Validation** - Sanitize all inputs
4. **Authorization** - Verify resource ownership
5. **Audit Logging** - Record all actions

\`\`\`typescript
// Example: Secure Server Action pattern
export async function secureAction(data: FormData) {
  "use server"
  
  // 1. Rate limiting
  const rateLimitResult = await checkRateLimit(endpoint, ip)
  if (!rateLimitResult.allowed) {
    return { error: "Too many requests" }
  }
  
  // 2. Authentication
  const session = await getSession()
  if (!session) {
    return { error: "Unauthorized" }
  }
  
  // 3. Input validation
  const validated = schema.safeParse(data)
  if (!validated.success) {
    return { error: "Invalid input" }
  }
  
  // 4. Business logic with audit logging
  await logAuditEvent(session.id, "action", details)
  
  return { success: true }
}
\`\`\`

---

## Deployment

The application is optimized for deployment on Vercel:

\`\`\`bash
# Deploy to Vercel
vercel deploy --prod
\`\`\`

### Pre-deployment Checklist

- [ ] All environment variables configured
- [ ] Database migrations executed
- [ ] Brevo sender email verified
- [ ] Security headers enabled
- [ ] Rate limiting configured

---

## License

MIT License - See LICENSE file for details.

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Submit a pull request

**Security vulnerabilities should be reported privately.**
