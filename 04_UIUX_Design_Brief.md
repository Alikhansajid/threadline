# UI/UX Design Brief
**Product:** Threadline — Fabric & Order Management SaaS
**Version:** 1.0 — Draft
**Reference:** uploaded "Dashdark X" admin dashboard template + accompanying color palette

---

## 1. Visual Direction

Dark-mode B2B SaaS aesthetic — the same register as the reference dashboard: near-black navy backgrounds, vibrant magenta-to-purple gradient as the single signature accent, clean sans-serif type, generous card padding, soft rounded corners, minimal borders. The goal is for Threadline to read as a confident, modern product on first glance — important specifically because the Buyer Portal is the one screen an export client outside Pakistan will actually see, and it needs to look like real software, not an internal tool.

## 2. Color System

Extracted directly from the uploaded palette (pixel-sampled, not estimated):

**Surfaces**
- `bg-base`: `#081027` — page background
- `bg-surface`: `#0A1739` — card/panel background
- `bg-surface-alt`: `#0A1330` — secondary panel/hover state

**Primary brand**
- `primary-start`: `#CC3CFE`
- `primary-end`: `#7133D4`
- Use as a 135° gradient (`linear-gradient(135deg, #CC3CFE 0%, #7133D4 100%)`) for primary buttons, the active sidebar item, and the hero/CTA areas. Don't use the gradient for body text or large surfaces — it's an accent, not a background.

**Secondary accents**
- `accent-purple`: `#8A51FF` — secondary chart series, icon accents
- `accent-cyan`: `#20C3FC` — "in progress" status, secondary chart series
- `accent-blue`: `#0F43FB` — links, secondary actions
- `accent-amber`: `#FDB62A` — "attention needed" status (delayed order, low stock)

**Status colors** (one addition beyond the source palette — it had no green, and a shipping-status product needs one)
- `status-success`: `#22C55E` — "Shipped" / "Completed" / on-time delivery
- `status-warning`: `#FDB62A` (reuse accent-amber) — at-risk deadline, low stock
- `status-danger`: `#F43F5E` — overdue order, failed payment

**Neutral/text scale** (dark → light, for hierarchy on dark backgrounds)
- `neutral-800`: `#081027` (same as bg-base — for borders barely visible against background)
- `neutral-700`: `#0A1330`
- `neutral-600`: `#0A1739`
- `neutral-500`: `#7F89AC` — muted/secondary text, placeholder text
- `neutral-400`: `#ADB9E1` — body text on dark surfaces
- `neutral-300`: `#D1DAF9`
- `neutral-200`: `#D9E0FA`
- `neutral-100`: `#FFFFFF` — primary headings, high-emphasis text

**Accessibility note**: verify `neutral-400` (#ADB9E1) on `bg-surface` (#0A1739) meets WCAG AA (4.5:1) for body text before shipping — it should pass, but confirm with a contrast checker once real typography is in place rather than assuming from the reference.

## 3. Typography

A geometric/rounded sans (the reference uses something in the Inter/Plus Jakarta Sans family). Recommendation: **Inter** for UI text (free, excellent at small sizes, ubiquitous in SaaS dashboards) with weight 600-700 for headings/KPI numbers and 400-500 for body text. Large KPI numbers (e.g., "$240.8K" in the reference) should be visually dominant — bigger and bolder than anything else on the card.

## 4. Component Patterns (from the reference, applied to Threadline)

- **Sidebar navigation**: icon + label, the active item gets a filled rounded-pill background using the primary gradient, not just a text color change.
- **Stat cards**: icon (small, muted color) + label (neutral-500) + large bold number (neutral-100) + a small pill badge showing change/status (green pill for positive, red/amber for negative or at-risk) — directly reusable for Threadline's dashboard ("Active Orders," "On-Time Rate," "Orders At Risk," "Fabric Stock Alerts").
- **Primary chart**: an area/line chart with gradient fill under the curve, used in the reference for revenue — for Threadline, repurpose this pattern for "Orders by stage over time" or "On-time delivery rate over the last 90 days."
- **Secondary bar chart panel**: alternating accent colors per bar, used in the reference for hourly profit — for Threadline, repurpose for "Orders per production stage right now," giving an at-a-glance bottleneck view.
- **Badges/pills**: rounded-full, small, colored background with darker/lighter text — reuse directly for order status (Confirmed/Sourcing/Cutting/.../Shipped) and for buyer-visible "On Track" vs "Delayed" indicators.
- **Cards**: rounded-2xl, `bg-surface`, subtle shadow, generous internal padding (24px+).

## 5. Key Screens

1. **Owner/Admin Dashboard** — stat cards (active orders, on-time %, orders at risk, fabric alerts) + the production-stage bar chart + a list of orders sorted by deadline urgency.
2. **Orders List** — table view, filterable by stage and buyer, each row showing a stage-pill and days-to-deadline.
3. **Order Detail / Pipeline View** — a horizontal stepper across the fixed stages (mirrors the reference's clean linear visual language), with a one-click "advance stage" action for the Production Manager and a read-only version of the same stepper for the Buyer Portal.
4. **Buyer Portal** — a deliberately stripped-down version of the Order Detail screen: stage stepper, ETA, attached documents/photos, no navigation to anything else in the app.
5. **Fabric Inventory** — simple table: type, GSM, color, quantity, manual adjust buttons.
6. **Settings & Billing** — org profile, team/role management (Clerk-backed), and a single "Manage subscription" button that hands off to the Stripe Customer Portal rather than rebuilding billing UI.

## 6. Layout Pattern

Persistent left sidebar (collapsible on smaller screens) + top bar with org/user context, matching the reference's structure exactly. Main content area uses a card-grid layout: stat cards in a top row, larger chart/table panels below.

## 7. Responsive / Mobile Considerations

The Production Manager is the role most likely to be on the factory floor with a phone rather than at a desk. The "advance stage" action specifically needs to work well one-handed on mobile — a single large tap target per stage, not a desktop-style dropdown menu. The Buyer Portal should also be fully usable on mobile, since buyers are likely checking it from their own phone while traveling or between meetings, not necessarily at a desktop.
