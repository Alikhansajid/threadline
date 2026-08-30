# Threadline SaaS — Security, Privacy & Compliance Audit Report

**Date of Audit**: August 30, 2026  
**Auditor**: Senior Application Security & Full-Stack Privacy Architecture Review  
**Application**: Threadline (Textile & Garment Buying-House OS / SaaS)  
**Target Markets**: International / Cross-Border (US, EU, South Asia, UK)  
**Audit Scope**: Full Codebase, Architecture, API Routes, Server Actions, Database/ORM, Cloud Integrations, and Compliance Posture.

---

## 1. Executive Summary

A comprehensive application security, data protection, and privacy audit was performed on the Threadline SaaS repository. The application handles critical business operational data, customer/company information, pricing/rates, transaction records, BOM/costing sheets, tech packs, buyer information, employee accounts, and authentication credentials.

The audit revealed **3 Critical (P0)** vulnerabilities, **8 High (P1)** vulnerabilities, **4 Medium (P2)** compliance and architectural gaps, and **2 Low/Informational (P3)** findings.

### Security Scorecard (Pre-Remediation)
| Severity | Count | Primary Impact |
| :--- | :--- | :--- |
| **Critical (P0)** | 3 | Full Account Takeover, Privilege Escalation, Stored XSS / Malware Hosting |
| **High (P1)** | 8 | Multi-Tenant IDOR, Cross-Tenant Tampering, Mass Assignment, No Rate Limiting |
| **Medium (P2)** | 4 | Missing CSP/HSTS, Incomplete Audit Logs, Missing GDPR Export/Erasure, Broken Doc Links |
| **Low (P3)** | 2 | OAuth Dangerous Account Linking, Password Complexity Policy |

> [!CAUTION]
> **Key Finding**: The application contained a direct account takeover flaw in `sendPasswordReset` where password reset tokens were returned in the HTTP API response, allowing any unauthenticated user to reset any account's password without email access.

---

## 2. Architecture & Data Inventory

### 2.1 System Architecture
- **Frontend / Framework**: Next.js 16 (App Router), React 19, Tailwind CSS v4, Lucide Icons, Framer Motion.
- **Backend**: Next.js Server Actions (`src/app/actions/*`) and API Route Handlers (`src/app/api/*`).
- **Database & ORM**: PostgreSQL via Neon/Supabase Pooler, Prisma ORM 7.8 with `@prisma/adapter-pg`.
- **Authentication**: Auth.js / NextAuth v5 (`jwt` session strategy, bcrypt password hashing, Google OAuth).
- **Payment & Subscription**: LemonSqueezy (Merchant of Record, Webhooks with HMAC SHA-256 verification).
- **File Storage**: Cloudflare R2 / AWS S3 SDK (Presigned URL generation).
- **Email Delivery**: Resend API (with Nodemailer SMTP fallback).

### 2.2 Data Classification & Inventory

| Category | Description / Fields | Storage Location | Retention / Sensitivity |
| :--- | :--- | :--- | :--- |
| **Highly Sensitive** | Passwords (bcrypt hashes), Reset tokens (SHA-256), Session JWTs, Payment customer IDs | Database (`User`, `PasswordResetToken`, `Subscription`) | High risk. Passwords salted & hashed; reset tokens must expire and never leak. |
| **Confidential Business** | Costing sheets, Unit prices, Profit margins, Payment terms, Bank accounts / IBAN / SWIFT, Commercial invoices | Database (`CostingSheet`, `InvoiceRecord`, `Organization`, `Order`) | Commercially sensitive. Strict multi-tenant isolation and RBAC required. |
| **Sensitive Personal** | User full names, email addresses, phone numbers, avatars, buyer representative names | Database (`User`, `BuyerProfile`, `TeamInvite`) | GDPR / CCPA Personal Data. Subject to access, correction, and erasure rights. |
| **Operational Data** | Production milestone progress, Cut-to-Pack logs, T&A schedules, BOM item consumption, Fabric inventory | Database (`OrderStage`, `StageProgressLog`, `StyleBOM`, `FabricInventoryItem`) | Operational factory records. Internal and buyer access governed by visibility rules. |
| **Technical & Telemetry** | IP addresses, User-Agents, Notification logs, Webhook payloads | Database (`NotificationLog`, `AuditLog`, Request Headers) | Required for security monitoring, abuse detection, and forensic investigations. |

---

## 3. Vulnerability Findings Log

### [P0 - CRITICAL] VULN-01: Password Reset Token Returned in API Response (Full Account Takeover)
- **CWE**: CWE-640 (Weak Password Recovery Mechanism)
- **Location**: `src/app/actions/user.ts` (lines 253, 250) & `src/app/forgot-password/page.tsx` (lines 25-27, 73-93)
- **Vulnerability**: `sendPasswordReset` generated a secure token but returned `{ success: true, devResetUrl: resetUrl }` in the HTTP response object. The forgot-password UI then displayed this link directly to the user.
- **Impact**: Any attacker knowing a victim's email address could trigger the password reset and immediately click the returned URL to overwrite the victim's password and take over their account without needing access to their email inbox. Furthermore, the unhashed token was logged to server stdout via `console.log`.
- **Remediation**:
  1. Remove `devResetUrl` from the return object in `sendPasswordReset`. Always return generic `{ success: true }` regardless of whether the email exists (preventing email enumeration).
  2. Remove the "Local Dev Quick Link" card from `src/app/forgot-password/page.tsx`.
  3. Remove unhashed token printing from server console logs.

---

### [P0 - CRITICAL] VULN-02: IDOR & Authentication Bypass in Profile Update & Password Change
- **CWE**: CWE-287 (Improper Authentication), CWE-639 (Authorization Bypass Through User-Controlled Key)
- **Location**: `src/app/actions/user.ts` (lines 66-78, 98-146)
- **Vulnerability**:
  1. In `updateUserProfile`: `const userId = data.userId || session?.user?.id;`. If an attacker passes `{ userId: victimId }`, the server updates the victim's name and image without verifying ownership.
  2. In `changePassword`: `const userId = data.userId || session?.user?.id;`. Lines 124-132 only check `data.currentPassword` if `user.password` is truthy. If a victim registered via Google OAuth (`user.password === null`), an attacker could invoke `changePassword({ userId: victimId, newPassword: "AttackerPass123!" })` with NO current password, setting a password on the victim's account and hijacking it.
- **Impact**: Arbitrary account takeover for OAuth accounts and arbitrary profile manipulation across all users.
- **Remediation**:
  1. Derive `userId` exclusively from `session.user.id`. Reject any client-supplied `userId`.
  2. Enforce strict session authentication: return `{ error: "Unauthorized" }` if `!session?.user?.id`.
  3. Require `currentPassword` verification for all password changes. For OAuth users adding a password for the first time, require a verified email token or re-authentication.

---

### [P0 - CRITICAL] VULN-03: Unrestricted File Upload & Stored XSS via Cloudflare R2 Presigned URLs
- **CWE**: CWE-434 (Unrestricted Upload of File with Dangerous Type), CWE-79 (Cross-Site Scripting)
- **Location**: `src/app/api/upload/presign/route.ts`
- **Vulnerability**: The endpoint generates presigned S3/R2 upload URLs without validating MIME types or file extensions. An attacker can request upload of HTML files, SVG files containing `<script>` payloads, or executable scripts (`.sh`, `.bat`, `.exe`), which are then served from `publicUrl` on the domain.
- **Impact**: Stored Cross-Site Scripting (XSS), phishing hosting, and distribution of malicious files under the application's domain. In addition, all uploaded customer files (tech packs, invoices) are assigned predictable public URLs without tenant access controls.
- **Remediation**:
  1. Implement strict MIME type whitelisting (allow only `application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`).
  2. Implement file extension validation and file size limits (e.g., max 25MB).
  3. Add a dedicated authenticated document download route `/api/documents/[id]` that verifies tenant authorization and issues time-limited signed URLs or streams with `Content-Disposition: attachment`.

---

### [P1 - HIGH] VULN-04: IDOR in `revokeBuyerAccess`
- **CWE**: CWE-639 (Authorization Bypass Through User-Controlled Key)
- **Location**: `src/app/actions/buyer.ts` (lines 228-247)
- **Vulnerability**: `revokeBuyerAccess(orderId, buyerUserId)` deletes `orderBuyerAccess` without verifying that `orderId` belongs to the authenticated user's `organization.id`.
- **Impact**: Any organization owner can delete buyer access records belonging to other factories.
- **Remediation**: Add `organizationId: organization.id` check before deleting.

---

### [P1 - HIGH] VULN-05: Mass Assignment in `saveCostingSheet`
- **CWE**: CWE-915 (Improperly Controlled Modification of Dynamically Determined Object Attributes)
- **Location**: `src/app/actions/costing.ts` (lines 8-58)
- **Vulnerability**: `saveCostingSheet` updates and creates records with `data: { ...data }` without Zod validation or field whitelisting.
- **Impact**: An attacker can tamper with `organizationId`, inject unvalidated fields, or corrupt costing records.
- **Remediation**: Define a strict Zod schema for costing sheets and extract only whitelisted fields.

---

### [P1 - HIGH] VULN-06: Tenant Data Leakage in `getStageDistribution`
- **CWE**: CWE-639 (Insecure Direct Object References)
- **Location**: `src/app/actions/progress.ts` (lines 9-11)
- **Vulnerability**: `getStageDistribution(organizationId?: string)` falls back to session org, but if `organizationId` is passed, it queries that organization's active orders without verifying membership.
- **Impact**: Cross-tenant operational data exposure (line item counts, stage progress).
- **Remediation**: Remove `organizationId` parameter or enforce that it matches `(await getOrgContext()).organization.id`.

---

### [P1 - HIGH] VULN-07: Cross-Tenant Schedule Tampering in `generateOrderTaSchedule`
- **CWE**: CWE-639 (IDOR)
- **Location**: `src/app/actions/ta.ts` (lines 25-90)
- **Vulnerability**: `generateOrderTaSchedule` accepts `orderId` but does not verify that the order belongs to the caller's organization before deleting and recreating schedule milestones.
- **Impact**: An attacker in Org A can tamper with or overwrite Org B's Time & Action schedule.
- **Remediation**: Query `order` with `where: { id: payload.orderId, organizationId: organization.id }` and reject if not found.

---

### [P1 - HIGH] VULN-08: Cross-Tenant Stage Reordering in `reorderStageTemplates`
- **CWE**: CWE-639 (IDOR)
- **Location**: `src/app/actions/stages.ts` (lines 86-107)
- **Vulnerability**: `reorderStageTemplates` updates `stageTemplate` records by ID in a transaction without scoping to `organizationId`.
- **Impact**: An attacker can modify stage order in competitor organizations.
- **Remediation**: Scope update to `where: { id: item.id, organizationId: organization.id }`.

---

### [P1 - HIGH] VULN-09: Unauthenticated Order View Manipulation in `recordBuyerView`
- **CWE**: CWE-862 (Missing Authorization)
- **Location**: `src/app/actions/recordBuyerView.ts` (lines 9-24)
- **Vulnerability**: Unauthenticated callers can invoke `recordBuyerView(orderId)` with any ID, modifying view counts and `lastBuyerViewAt` timestamps.
- **Impact**: Telemetry corruption and denial-of-audit integrity.
- **Remediation**: Require active session and verify that the user either belongs to the factory or has an active `orderBuyerAccess` record.

---

### [P1 - HIGH] VULN-10: Cross-Tenant Activity Log Injection in `logClientActivity`
- **CWE**: CWE-639 (Insecure Direct Object Reference)
- **Location**: `src/app/actions/activity.ts` (lines 5-10)
- **Vulnerability**: `logClientActivity(orgId, action, orderId)` accepts `orgId` from the client without verifying the user belongs to that organization.
- **Impact**: Falsification of audit activity logs across tenants.
- **Remediation**: Derive `orgId` from `session.user.organizationId`.

---

### [P1 - HIGH] VULN-11: Absence of Rate Limiting & Abuse Prevention
- **CWE**: CWE-307 (Improper Restriction of Excessive Authentication Attempts)
- **Location**: Global / Next.js Middleware & Auth Routes
- **Vulnerability**: No rate limiting exists for `/sign-in`, credentials authentication, password resets, registration, or upload presigning.
- **Impact**: Vulnerable to brute force attacks, credential stuffing, email spamming, and denial-of-service.
- **Remediation**: Implement a resilient in-memory / sliding-window rate limiter utility (`src/lib/rate-limiter.ts`) enforcing limits on authentication, password reset, and registration endpoints.

---

### [P2 - MEDIUM] VULN-12: Incomplete HTTP Security Headers
- **CWE**: CWE-1021 (Improper Restriction of Rendered UI Layers or Frames)
- **Location**: `next.config.ts`
- **Vulnerability**: Lacks `Content-Security-Policy` (CSP), `Strict-Transport-Security` (HSTS), and `X-Permitted-Cross-Domain-Policies`.
- **Remediation**: Add comprehensive security headers in `next.config.ts`.

---

### [P2 - MEDIUM] VULN-13: Incomplete Security Audit Logging
- **CWE**: CWE-778 (Insufficient Logging)
- **Location**: `src/app/actions/audit.ts`
- **Vulnerability**: `AuditLog` does not record authentication events (login, logout, password reset, login failure), team changes (invite, member removal), or data export operations. IP address and User-Agent are not captured.
- **Remediation**: Enhance `recordAuditEvent` to support security events (`AUTH`, `SECURITY`, `EXPORT`) and record IP/User-Agent.

---

### [P2 - MEDIUM] VULN-14: GDPR / Privacy Rights Architecture Gaps
- **CWE**: Privacy & Compliance (GDPR Art. 15, 17, 20)
- **Location**: `src/app/dashboard/settings`, Legal Documentation
- **Vulnerability**:
  - No self-service personal data export (Right to Data Portability).
  - No account deletion / data erasure action (Right to Erasure).
  - No public `/privacy` or `/terms` pages describing processing roles and data transfers.
- **Remediation**:
  1. Implement `exportPersonalData` server action and UI button in settings.
  2. Implement `requestAccountDeletion` server action with confirmation safeguards.
  3. Create legal and privacy documentation pages (`/privacy`, `/terms`).

---

### [P2 - MEDIUM] VULN-15: Missing Document Access Route (`/api/documents/[id]`)
- **CWE**: CWE-404 / 404 Error & Missing Access Control
- **Location**: `src/app/buyer-portal/orders/[id]/page.tsx` (line 356)
- **Vulnerability**: Links to `/api/documents/${doc.id}` which was never implemented.
- **Remediation**: Implement `src/app/api/documents/[id]/route.ts` with tenant & buyer authorization checks and signed R2 download redirects.

---

### [P3 - LOW] VULN-16: Dangerous OAuth Account Linking
- **CWE**: CWE-287
- **Location**: `src/auth.ts` (line 33)
- **Vulnerability**: `allowDangerousEmailAccountLinking: true` in Google provider without verified email gating.
- **Remediation**: Enforce email normalization and ensure email accounts cannot be pre-created by unverified parties without proper safeguards.

---

### [P3 - LOW] VULN-17: Password Complexity Policy
- **CWE**: CWE-521 (Weak Password Requirements)
- **Location**: `src/app/actions/user.ts` (lines 16-21)
- **Vulnerability**: Requires 8 chars, 1 uppercase, 1 number; lacks lowercase or special character checks.
- **Remediation**: Enhance Zod schema to require lowercase and minimum length of 8-12 characters.

---

## 4. GDPR & US Privacy Analysis: Controller vs. Processor

| Data Category | Purpose | Threadline Role | Customer / Factory Role | Legal Basis / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Account & User Credentials** | User authentication, identity management, billing account | **Data Controller** | — | Contractual Necessity (Art. 6(1)(b) GDPR) |
| **Factory Operational & Order Data** | Tracking garment milestones, cutting, sewing, packing | **Data Processor** | **Data Controller** | Data Processing Agreement (DPA) required |
| **Buyer Contact Info (Shared by Factory)** | Order notifications, milestone status sharing | **Data Processor** | **Data Controller** | Factory must have legal basis to share buyer contact details |
| **Subscription & Billing Data** | Processing SaaS subscription charges | **Joint Controller / Controller** with LemonSqueezy | Customer | Legal obligation & contract. Payment card data handled by LemonSqueezy (PCI-DSS Level 1). |
| **Technical Telemetry & Security Logs** | Threat detection, DDoS prevention, rate limiting | **Data Controller** | — | Legitimate Interest (Art. 6(1)(f) GDPR) / Security Compliance |

*Note: The above table provides technical and operational classifications. Final DPA and privacy policies require formal review by qualified legal counsel.*

---

## 5. Third-Party Subprocessor Register

| Provider | Purpose | Data Transferred | Processing Location | DPA / Privacy Shield |
| :--- | :--- | :--- | :--- | :--- |
| **Neon / Supabase** | PostgreSQL Cloud Database | Encrypted database records, customer data | AWS US/EU Regions | DPA required |
| **Cloudflare R2 / AWS S3** | Object storage (Tech packs, images, export docs) | Uploaded media, documents | Global Edge / US | Standard Contractual Clauses (SCC) |
| **LemonSqueezy** | Merchant of Record & Payment Gateway | Customer email, billing address, organization ID | US | PCI-DSS Compliant MoR |
| **Resend** | Transactional Email Delivery | Recipient email, notification text, factory name | US | DPA required |
| **Google (OAuth)** | Federated Authentication | User profile, verified email, user ID | US / Global | Google Cloud Terms |

---

## 6. Technical Remediation Roadmap

1. **Phase 1: Critical Security Fixes (P0)**
   - Fix password reset token exposure in `src/app/actions/user.ts` and `src/app/forgot-password/page.tsx`.
   - Fix IDOR and OAuth password hijack in `updateUserProfile` and `changePassword`.
   - Implement MIME type whitelisting and upload validation in `src/app/api/upload/presign/route.ts`.
2. **Phase 2: Access Control & IDOR Hardening (P1)**
   - Patch IDORs in `revokeBuyerAccess`, `saveCostingSheet`, `getStageDistribution`, `generateOrderTaSchedule`, `reorderStageTemplates`, `recordBuyerView`, and `logClientActivity`.
   - Implement rate limiting utility (`src/lib/rate-limiter.ts`) and apply to auth/reset/upload routes.
3. **Phase 3: Secure Document Proxy & Audit Logging (P2)**
   - Create `/api/documents/[id]/route.ts` with tenant/buyer verification.
   - Enhance `AuditLog` to capture security events, IP addresses, and User-Agents.
   - Configure HTTP security headers (CSP, HSTS, X-Frame-Options) in `next.config.ts`.
4. **Phase 4: Privacy & GDPR Technical Controls (P2)**
   - Implement `exportPersonalData` (Data Portability) and `deleteUserAccount` (Right to Erasure) in `src/app/actions/user.ts`.
   - Add Privacy Policy (`/privacy`) and Terms of Service (`/terms`) pages.
