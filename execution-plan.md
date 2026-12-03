# Ecommerce Admin Dashboard — Execution Plan

## Goal

Upgrade Mitra Shop's existing admin area into a polished, reliable day-to-day ecommerce workspace that feels like part of the current storefront. Improve the existing admin rather than creating a separate application. This document is the plan only; implementation starts after approval.

## Current state

- The Next.js App Router admin is under `app/admin/`, with a shared shell and page components in `src/AdminWorkspace.jsx`.
- `admin.css` already provides a responsive sidebar, tables, dialogs, status indicators, and a purple/lavender visual language. The storefront loads DM Sans and Manrope and uses a related purple palette.
- Admin JWT-protected APIs already support dashboard summary data, product/project CRUD, category CRUD, order listing/status changes, customer search, and signed image-upload preparation.
- The overview currently shows five summary figures and five latest orders. Orders are capped at 250 records; customers at 300. Product listings are paginated.
- The current data supports products, stock quantity, categories, customers, order totals, payment labels/status, delivery details, and order-status history.
- There are no current coupon/discount, refund/return, shipment-provider, payment-gateway, stock-movement, admin-role, or audit-log workflows in the models and APIs. Checkout payment is simulated.

## Product and UX direction

- Keep the Mitra Shop identity: clear typography, purple primary actions, restrained lavender surfaces, neutral backgrounds, and existing DM Sans/Manrope fonts. Reconcile admin colors with storefront tokens rather than introducing a competing visual theme.
- Make the workspace operational and scannable: clear page titles, consistent page actions, useful filters, readable data density, visible status, and contextual empty/loading/error states.
- Keep desktop navigation persistent and make it a keyboard-accessible mobile drawer. Ensure tables and detail views remain usable on narrow screens.
- Use shared patterns for metric cards, filters, tables, status badges, confirmation dialogs, toasts, and detail panels. Preserve explicit error feedback for failed operations.
- Prefer existing CSS and API conventions. Add a charting dependency only if implementation demonstrates that native SVG/CSS cannot meet the required interaction and accessibility needs.

## Proposed navigation

1. Overview
2. Orders
3. Products
4. Inventory
5. Categories and projects
6. Customers
7. Analytics
8. Promotions — only after the discount rules and storefront/checkout behavior are defined
9. Settings and access — include only settings and permissions that have real server-side support

Keep the primary navigation focused. Place account/access and sign-out actions in a predictable utility area.

## Execution phases

### Phase 1 — Admin foundation and visual system

- Audit current page and API behavior before changing shared components.
- Refine the shared shell, navigation hierarchy, active-page indication, page headers, spacing, responsive behavior, focus states, and accessible names/landmarks.
- Standardize shared UI states and controls without changing storefront styles or unrelated routes.
- Keep all admin API requests authenticated and preserve the existing sign-in/sign-out flow.

**Exit checks**

- Every existing admin route remains reachable and retains its current core behavior.
- Desktop and mobile navigation work with mouse, touch, and keyboard.
- No horizontal overflow or inaccessible controls at supported viewport sizes.

### Phase 2 — Useful, trustworthy overview

- Upgrade the overview with a selectable reporting period and clearly defined KPIs: gross/net revenue as supported by stored data, order count, average order value, pending fulfillment, new customers, and low/out-of-stock products.
- Add a time-series sales/orders visualization, order-status breakdown, top-selling products, and actionable low-stock/recent-order lists.
- Make the date range explicit and consistent across cards and charts. Compare with the previous equivalent period only where the data supports an accurate comparison.
- Extend the protected dashboard API with bounded, efficient database aggregations and clear response definitions; avoid computing business metrics from a capped client-side list.
- Define how cancelled orders and stored payment states affect each metric; show a meaningful empty state when there is no sales history.

**Exit checks**

- KPI totals and chart data agree with the underlying orders for tested date ranges, including empty data, cancellations, and timezone boundaries.
- Loading, API/database error, and no-data states are visibly distinct.

### Phase 3 — Orders and fulfillment workspace

- Add server-side search by order ID/customer, date and status filters, pagination, result counts, and practical sorting.
- Improve order detail view with itemized totals, customer/contact and delivery data, payment state, and chronological status history.
- Keep status transitions explicit and confirmed; record the reason/note and timestamp in history. Make invalid transitions impossible or clearly rejected by the server.
- Add operational queues such as awaiting fulfillment and delayed attention only when the stored data can support them.
- Do not offer refunds, returns, labels, or carrier tracking until the corresponding business rules and payment/shipping integrations exist.

**Exit checks**

- Search/filter/pagination are performed consistently on the server and work together without losing the selected order context.
- Unauthorized requests remain rejected; status updates validate input and preserve history.

### Phase 4 — Catalog and inventory operations

- Improve product, project, and category management with robust search/filter/sort, pagination, visible publication state, and clear create/edit validation.
- Add inventory views for in-stock, low-stock, and out-of-stock products, configurable low-stock thresholds, and stock adjustment with a required reason.
- If stock adjustments must be auditable, add a stock-movement record and safe server-side update operation before exposing adjustment controls. Do not silently overwrite stock or infer stock from storefront data.
- Review bulk actions and deletion behavior; confirm destructive operations and communicate dependency/validation failures.
- Retain image upload constraints and clearly show upload progress/failure and image previews.

**Exit checks**

- Product/category validation matches the server schema and errors are actionable.
- Stock changes are durable, validated, and traceable if movement history is in scope; concurrent updates cannot silently corrupt quantity.
- Storefront catalog behavior remains intact after admin edits.

### Phase 5 — Customer workspace and analytics

- Upgrade customer search to server-side pagination and provide a read-only customer profile with order history, order count, and lifetime spend derived from stored orders.
- Add an analytics page that reuses the overview's period definitions and aggregations: sales/orders trends, product performance, and customer summaries.
- Minimize displayed personal data to operational needs and avoid exposing password/session secrets.
- Do not add unsupported customer editing, messaging, loyalty, or segmentation actions without requirements and server-side behavior.

**Exit checks**

- Customer metrics reconcile with eligible orders and are not calculated from truncated result sets.
- Search results and profile details handle missing or legacy customer associations safely.

### Phase 6 — Promotions, settings, and production hardening (scope gate)

- Before implementation, agree on discount/coupon rules and how checkout validates, applies, expires, and accounts for them. This requires a persisted model and coordinated checkout/order changes; it is not admin-only UI.
- Define which store settings are needed and stored server-side. Add admin roles/permissions and an audit log if multiple staff accounts or accountable changes are required.
- Assess session expiry, credential rotation/recovery, rate limiting, and deployment configuration using the existing authentication design.
- Treat payment/refund and shipping/carrier integrations as separate integrations with explicit provider and operational requirements; do not simulate success in the admin.

**Exit checks**

- Every enabled action has a validated server-side implementation, authorized access, durable data, and an auditable outcome where appropriate.
- Unimplemented integrations are clearly excluded rather than represented by nonfunctional controls.

## Cross-cutting quality requirements

- Protect every admin data and mutation endpoint; validate request input on the server and return clear error responses.
- Use bounded server-side queries, indexes where justified, and consistent pagination for growing datasets.
- Cover permissions, validation, metric aggregation, pagination/filter combinations, status updates, stock adjustments, and error/empty states with focused tests.
- Preserve responsive behavior, keyboard operation, visible focus, semantic labels, sufficient contrast, and non-color status cues.
- Verify against the actual data returned by MongoDB; never present sample or fabricated business figures as live metrics.
- Keep changes limited to the admin experience and directly required protected APIs/models; do not redesign storefront pages in this work.

## Delivery and verification

1. Confirm this plan and any Phase 6 scope decisions before implementation.
2. Implement in phases, keeping each phase reviewable and functional before starting the next.
3. Run focused tests for changed behavior and `npm run build`; the current package does not define a test or lint script, so use the project's available checks and add only focused test support if required.
4. Manually verify admin login/logout, all existing admin routes, API unauthorized behavior, representative CRUD/order flows, empty/error states, and desktop/mobile layouts.
5. Review the final change set for unintended storefront impact and document any feature intentionally deferred for missing data or integrations.
