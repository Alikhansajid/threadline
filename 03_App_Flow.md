# App Flow
**Product:** Threadline — Fabric & Order Management SaaS
**Version:** 1.0 — Draft

This document walks through the core journeys end to end, per role.

---

## 1. Onboarding Flow (Factory Owner)

1. Owner lands on marketing page, clicks "Start free trial."
2. Clerk sign-up (email or Google) → Clerk Organization is created automatically, Owner becomes the org's first Admin.
3. Short onboarding form: factory name, location, primary product type (knitwear, woven, etc.) — stored on the `Organization` record.
4. Owner invites the Production Manager by email (Clerk org invitation) — manager accepts and lands directly in the dashboard, no separate signup flow.
5. 14-day trial begins automatically; no card required until trial ends or the Owner chooses a plan early.
6. On trial expiry or early upgrade: Owner is routed to plan selection (Starter/Growth/Scale) → Stripe Checkout → webhook confirms → `Subscription` record activated.

## 2. Order Lifecycle Flow (Production Manager)

1. Production Manager clicks "New Order," fills buyer name, garment style, quantity, sizes, fabric type/GSM, deadline.
2. Order is created with status `Order Confirmed` and appears on the dashboard immediately.
3. As work progresses, the Production Manager advances the order through stages with a single click/tap (no form re-entry per stage) — `Fabric Sourcing → Cutting → Stitching → Dyeing/Printing → Finishing → QC → Packed → Shipped`.
4. Each transition writes a row to `OrderStageHistory` (timestamp + user who made the change).
5. Supabase Realtime pushes the change to any open Buyer Portal session for that order — no polling, no manual refresh.
6. On `Shipped`, the order moves to a "Completed" list; it remains visible in history but no longer counts toward active-order limits for billing tier purposes.

## 3. Buyer Portal Flow (Export Buyer)

1. Production Manager or Owner generates a Buyer invite link tied to a specific order (or a set of orders for a repeat buyer).
2. Buyer opens the link — no password, a short-lived magic link authenticates them directly into a scoped, read-only view.
3. Buyer sees: current stage, a visual timeline of stages completed so far, estimated delivery date, and any attached documents/photos for that order.
4. Buyer's session subscribes to that order's Realtime channel — if the stage changes while they're viewing, it updates live.
5. Buyer cannot see other orders, other buyers, fabric inventory, or billing information under any circumstance — this boundary is enforced server-side, not just hidden in the UI (see Security doc).

## 4. Billing Flow

1. Trial countdown shown subtly in the dashboard once under 5 days remaining.
2. Owner selects a plan → redirected to Stripe Checkout (hosted, USD).
3. `checkout.session.completed` webhook → `Subscription` row created/updated with plan tier and status `active`.
4. Ongoing: Stripe handles renewal automatically. `invoice.payment_failed` webhook → `Subscription.status` set to `past_due` → in-app banner warns the Owner, grace period before feature lock.
5. Owner can self-serve plan changes or cancellation through the Stripe Customer Portal, linked from in-app Settings — no custom billing UI needs to be built for upgrades/downgrades/cancellations.

## 5. Notification Flow

1. A stage change, a new order assigned, or a deadline approaching within 48 hours triggers a notification event.
2. v1: an email via Resend to the relevant Buyer and/or Owner.
3. Phase 2: the same event also fires a WhatsApp Business API message, since that's where factory staff and buyers already expect updates to land.
4. All notification sends are logged (`NotificationLog`) for debugging and to avoid duplicate sends on retried webhook/event processing.
