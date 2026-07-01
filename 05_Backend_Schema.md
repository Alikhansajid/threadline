# Backend Schema
**Product:** Threadline — Fabric & Order Management SaaS
**ORM:** Prisma · **Database:** PostgreSQL (Supabase)
**Version:** 1.0 — Draft

---

## 1. Design Principles

- **Clerk owns identity**; the database never stores passwords. `OrgMembership` mirrors Clerk's org/role data so the app can join it against orders, inventory, etc.
- **Every tenant-scoped table carries `organizationId`** and an index on it. There is no table that holds another organization's data without that column — this is the foundation of tenant isolation (see Security doc).
- **Stage history is append-only.** `Order.currentStage` is a fast-read cache of the latest stage; `OrderStageHistory` is the source of truth for "who changed what, when," which doubles as both an audit trail and the data behind future analytics (Phase 2).
- **Files are referenced by object key, not public URL.** Cloudflare R2 objects are fetched through signed URLs generated at request time, never stored as permanently public links.

## 2. Entity Overview

```
Organization 1───* OrgMembership
Organization 1───* Order 1───* OrderStageHistory
Organization 1───* Order 1───* OrderDocument
Organization 1───* FabricInventoryItem
Organization 1───* BuyerInvite ───0..1 Order
Organization 1───1 Subscription
Organization 1───* NotificationLog
```

## 3. Prisma Schema

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Organization {
  id          String   @id @default(cuid())
  clerkOrgId  String   @unique
  name        String
  location    String?
  productType String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  memberships   OrgMembership[]
  orders        Order[]
  fabricItems   FabricInventoryItem[]
  buyerInvites  BuyerInvite[]
  subscription  Subscription?
  notifications NotificationLog[]
}

enum OrgRole {
  OWNER
  PRODUCTION_MANAGER
}

model OrgMembership {
  id             String       @id @default(cuid())
  clerkUserId    String
  organizationId String
  role           OrgRole
  createdAt      DateTime     @default(now())

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@unique([clerkUserId, organizationId])
  @@index([organizationId])
}

enum OrderStage {
  ORDER_CONFIRMED
  FABRIC_SOURCING
  CUTTING
  STITCHING
  DYEING_PRINTING
  FINISHING
  QC
  PACKED
  SHIPPED
}

model Order {
  id             String     @id @default(cuid())
  organizationId String
  buyerName      String
  garmentStyle   String
  quantity       Int
  sizesBreakdown Json
  fabricType     String
  fabricGsm      Int?
  deadline       DateTime
  currentStage   OrderStage @default(ORDER_CONFIRMED)
  createdAt      DateTime   @default(now())
  updatedAt      DateTime   @updatedAt

  organization   Organization        @relation(fields: [organizationId], references: [id])
  stageHistory   OrderStageHistory[]
  buyerInvites   BuyerInvite[]
  documents      OrderDocument[]

  @@index([organizationId])
  @@index([organizationId, currentStage])
}

model OrderStageHistory {
  id              String     @id @default(cuid())
  orderId         String
  stage           OrderStage
  changedByUserId String
  changedAt       DateTime   @default(now())

  order           Order @relation(fields: [orderId], references: [id])

  @@index([orderId])
}

model OrderDocument {
  id         String   @id @default(cuid())
  orderId    String
  r2Key      String
  fileName   String
  uploadedAt DateTime @default(now())

  order      Order @relation(fields: [orderId], references: [id])

  @@index([orderId])
}

model FabricInventoryItem {
  id             String   @id @default(cuid())
  organizationId String
  fabricType     String
  gsm            Int?
  color          String?
  quantityMeters Float
  updatedAt      DateTime @updatedAt

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
}

model BuyerInvite {
  id             String    @id @default(cuid())
  organizationId String
  orderId        String?
  email          String
  tokenHash      String    @unique
  expiresAt      DateTime
  createdAt      DateTime  @default(now())

  organization   Organization @relation(fields: [organizationId], references: [id])
  order          Order?       @relation(fields: [orderId], references: [id])

  @@index([organizationId])
}

enum PlanTier {
  STARTER
  GROWTH
  SCALE
}

enum SubscriptionStatus {
  TRIALING
  ACTIVE
  PAST_DUE
  CANCELED
}

model Subscription {
  id                   String              @id @default(cuid())
  organizationId       String              @unique
  stripeCustomerId     String              @unique
  stripeSubscriptionId String?             @unique
  plan                 PlanTier            @default(STARTER)
  status               SubscriptionStatus  @default(TRIALING)
  trialEndsAt          DateTime?
  currentPeriodEnd     DateTime?
  updatedAt            DateTime            @updatedAt

  organization Organization @relation(fields: [organizationId], references: [id])
}

model NotificationLog {
  id             String   @id @default(cuid())
  organizationId String
  orderId        String?
  channel        String
  recipient      String
  eventType      String
  sentAt         DateTime @default(now())
  success        Boolean

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
}
```

## 4. Notes on Specific Fields

- `BuyerInvite.tokenHash` stores a hash of the magic-link token, never the raw token — the raw token only ever exists in the emailed link itself, mirroring how password reset tokens should be handled.
- `Order.sizesBreakdown` is `Json` rather than a separate table because the size grid (S/M/L/XL quantities) is small, fixed-shape data that's always read/written as a whole — a separate table would add a join for no real benefit at this scale.
- `OrderStageHistory.changedByUserId` stores the Clerk user ID directly rather than relating to a local `User` table, since Clerk remains the source of truth for who that user is — the app doesn't need to duplicate user profile data it doesn't use elsewhere.

## 5. Migrations

Use `prisma migrate dev` locally and `prisma migrate deploy` in CI/CD against staging and production — never `db push` against production, since it can silently drop columns without a reviewable migration file.
