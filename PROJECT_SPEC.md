# FULL TECHNICAL SPECIFICATION: GLOBAL POD E-COMMERCE

## 1. DIRECTORY STRUCTURE (LOCKED)

AI Agent MUST strictly follow this Next.js App Router folder layout:

```text
├── prisma/
│   ├── schema.prisma           # Database schema
│   └── seed.ts                 # Seed 3-5 initial products & variants
├── src/
│   ├── app/
│   │   ├── (storefront)/       # Public customer-facing routes
│   │   │   ├── page.tsx        # Landing page + Product Grid
│   │   │   ├── products/[slug]/page.tsx
│   │   │   ├── cart/page.tsx
│   │   │   ├── checkout/page.tsx
│   │   │   ├── order/[orderNumber]/page.tsx
│   │   │   └── policies/[type]/page.tsx # shipping, refund, privacy, terms
│   │   ├── admin/              # Protected basic order dashboard (HTTP Basic Auth)
│   │   │   └── orders/page.tsx # View orders, retry failed POD submissions
│   │   └── api/
│   │       ├── checkout/
│   │       │   ├── create-order/route.ts
│   │       │   └── capture-order/route.ts
│   │       ├── webhooks/
│   │       │   ├── paypal/route.ts
│   │       │   └── pod/route.ts
│   │       └── admin/
│   │           └── retry-pod/route.ts
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives
│   │   ├── storefront/         # Navbar, Footer, ProductCard, VariantSelector, CartDrawer
│   │   └── checkout/           # ShippingForm, PayPalButtonWrapper
│   ├── lib/
│   │   ├── db.ts               # Prisma singleton client
│   │   ├── env.ts              # Zod validation for environment variables
│   │   └── utils.ts            # Currency formatter, order number generator
│   ├── services/
│   │   ├── paypal.service.ts   # PayPal OAuth token, Create/Capture Order, Webhook signature verify
│   │   ├── pod.service.ts      # Printify/Merchize adapter (submit order, parse tracking)
│   │   └── email.service.ts    # Resend transactional emails (Order Confirmation, Shipped)
│   └── store/
│       └── cart.store.ts       # Zustand cart state persisted to localStorage
├── .env.example
└── PROJECT_SPEC.md
```

---

## 2. ENVIRONMENT VARIABLES (`.env.example`)

```env
# Database (Supabase / Neon)
DATABASE_URL="postgresql://user:pass@host:5432/db?sslmode=require"

# App Config
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ADMIN_SECRET_TOKEN="your_strong_admin_password"

# PayPal REST API (Sandbox first, then Live)
PAYPAL_MODE="sandbox" # "sandbox" | "live"
NEXT_PUBLIC_PAYPAL_CLIENT_ID=""
PAYPAL_CLIENT_SECRET=""
PAYPAL_WEBHOOK_ID=""

# POD Provider (Printify)
POD_PROVIDER="printify"
PRINTIFY_API_TOKEN=""
PRINTIFY_SHOP_ID=""
PRINTIFY_WEBHOOK_SECRET=""

# Transactional Email (Resend Free Tier)
RESEND_API_KEY=""
EMAIL_FROM="orders@yourdomain.com"
```

---

## 3. DETAILED DATABASE SCHEMA (`prisma/schema.prisma`)

- **`Product`**: `id`, `slug` (unique), `title`, `description`, `images` (String[]), `sizeChartJson` (Json), `isActive` (Boolean), `createdAt`.
- **`ProductVariant`**:
  - `id`, `productId`, `sku` (unique), `color` (String), `colorHex` (String), `size` (String).
  - `priceUsd` (Decimal 10,2 - allows surcharge for 2XL/3XL, e.g., $24.99 for S-XL, $27.99 for 2XL).
  - `baseCostUsd` (Decimal 10,2 - tracks exact Printify/Merchize cost for profit calculation).
  - `providerProductId` (String), `providerVariantId` (Int/String).
  - `inStock` (Boolean, default true).
- **`Order`**:
  - `id`, `orderNumber` (unique, e.g., `ORD-849201`), `customerEmail`, `customerName`.
  - `shippingAddress` (Json: `{ line1, line2, city, state, postalCode, countryCode }`).
  - `subtotalUsd` (Decimal), `shippingFeeUsd` (Decimal), `totalUsd` (Decimal).
  - `paypalOrderId` (unique, nullable), `paypalCaptureId` (unique, nullable).
  - `paymentStatus`: `PENDING` | `PAID` | `FAILED` | `REFUNDED`.
  - `fulfillmentStatus`: `UNFULFILLED` | `SUBMITTED` | `FAILED_SUBMISSION` | `IN_PRODUCTION` | `SHIPPED` | `DELIVERED`.
  - `podOrderId` (nullable), `podErrorMessage` (Text, nullable - stores API error for debugging).
  - `trackingNumber` (nullable), `trackingCarrier` (nullable), `trackingUrl` (nullable).
  - `createdAt`, `updatedAt`.
- **`OrderItem`**: `id`, `orderId`, `variantId`, `quantity` (Int), `unitPriceUsd` (Decimal).
- **`WebhookLog`**: `id`, `source` (`PAYPAL` | `POD`), `eventId` (unique - prevents duplicate processing), `eventType`, `payload` (Json), `processed` (Boolean), `createdAt`.

---

## 4. BUSINESS LOGIC & PRICING RULES

1. **Shipping Calculation:**
   - Standard US/EU Shipping: Flat rate `$4.99 USD` for orders `< $50.00 USD`.
   - Free Shipping: `$0.00 USD` for orders `>= $50.00 USD`.
2. **Server-Side Price Verification:**
   - Client sends `[{ variantId, quantity }]` + `shippingAddress`.
   - Backend queries `ProductVariant` from DB, calculates `subtotalUsd`, `shippingFeeUsd`, and `totalUsd`. Never trust prices sent from frontend.
3. **Failure Recovery (Critical):**
   - If PayPal capture succeeds (`PAID`) but `pod.service.ts` fails (network timeout / invalid address / API 500):
     - Catch error, save message to `Order.podErrorMessage`, set `fulfillmentStatus = FAILED_SUBMISSION`.
     - Do NOT fail the PayPal response to the customer (customer already paid).
     - Admin can view `/admin/orders` and click **"Retry POD Submission"** to re-trigger `pod.service.ts`.

---

## 5. API CONTRACTS (EXACT SPECIFICATIONS)

### `POST /api/checkout/create-order`

- **Request:** `{ items: [{ variantId: string, quantity: number }], customer: { name: string, email: string }, address: { line1: string, line2?: string, city: string, state: string, postalCode: string, countryCode: string } }`
- **Validation:** Use `zod`. Require 2-letter ISO `countryCode` (e.g., `US`, `CA`, `GB`, `AU`, `DE`) and valid US 2-letter `state` code if `countryCode === 'US'`.
- **Action:** Create `Order` (`PENDING`) in DB -> Call PayPal `POST /v2/checkout/orders` (`intent: "CAPTURE"`) -> Save `paypalOrderId` -> Return `{ paypalOrderId, orderNumber }`.

### `POST /api/checkout/capture-order`

- **Request:** `{ paypalOrderId: string }`
- **Action:**
  1. Call PayPal `POST /v2/checkout/orders/{paypalOrderId}/capture`.
  2. Verify response `status === "COMPLETED"`.
  3. Inside DB transaction: Update `paymentStatus = PAID`, save `paypalCaptureId`.
  4. Trigger async `submitOrderToPOD(order.id)` & send Order Confirmation email via Resend.
  5. Return `{ success: true, orderNumber: order.orderNumber }`.

### `POST /api/webhooks/paypal`

- **Action:** Verify PayPal headers (`paypal-transmission-id`, `paypal-transmission-sig`, `paypal-cert-url`, `paypal-auth-algo`) via PayPal `/v1/notifications/verify-webhook-signature`.
- **Idempotency:** Check `WebhookLog` by `event.id`. If exists, return `200 OK` immediately.
- **Fallback:** If `event_type === "PAYMENT.CAPTURE.COMPLETED"` and Order is still `PENDING` (e.g., user closed browser right after paying), mark `PAID` and trigger `submitOrderToPOD(order.id)`.

### `POST /api/webhooks/pod`

- **Action:** Handle Printify `order:shipment:created` event -> Update `Order` (`fulfillmentStatus = SHIPPED`, `trackingNumber`, `trackingUrl`) -> Send Shipping Notification email via Resend.

---

## 6. GRANULAR EXECUTION PHASES

### Phase 1: Project Scaffolding & Database (Day 1)

- [x] Initialize Next.js 14/15 (App Router, TypeScript, Tailwind CSS) + install `prisma`, `@prisma/client`, `zod`, `zustand`, `lucide-react`, `@paypal/react-paypal-js`, `resend`.
- [x] Install `shadcn/ui` components: `button`, `input`, `label`, `select`, `badge`, `card`, `sheet`, `separator`, `table`, `toast` (Sonner, the current Radix registry replacement).
- [x] Write `prisma/schema.prisma`, run `npx prisma db push`, and create `prisma/seed.ts` with 3 mock products (including S–2XL pricing tiers).

### Phase 2: Storefront UI & Cart State (Day 2 - Day 3)

- [x] Build `src/store/cart.store.ts` (add item, update qty, remove item, calculate subtotal & free shipping threshold progress bar).
- [x] Build Storefront Layout (`Navbar` with cart counter, `Footer` with links to `/policies/shipping`, `/policies/refund`, `/policies/privacy`, `/policies/terms`).
- [x] Build `/` (Minimalist Hero + 3-column Product Grid + Trust Badges: _100% Cotton, Printed in USA/EU, 30-Day Quality Guarantee_).
- [x] Build `/products/[slug]` (Image gallery, Color swatch selector, Size selector with dynamic price update, Size Chart modal, Add to Cart).
- [x] Build `/policies/[type]` with the complete copy from `POLICY_TEMPLATES.md`.

### Phase 3: Checkout, PayPal & Email Integration (Day 4 - Day 5)

- [x] Build `/checkout` (Two-column layout: Left = Shipping Form with Zod validation; Right = Order Summary + `@paypal/react-paypal-js` buttons).
- [x] Implement `src/services/paypal.service.ts` + `/api/checkout/create-order` + `/api/checkout/capture-order`.
- [x] Implement `/api/webhooks/paypal` with signature verification and `WebhookLog` idempotency.
- [x] Build `/order/[orderNumber]` public order tracking page (shows order items, payment status, fulfillment status badge, and clickable tracking link).

### Phase 4: POD Fulfillment & Mini Admin Dashboard (Day 6)

- [x] Implement `src/services/pod.service.ts` mapping internal `Order` schema to Printify `/v1/shops/{shop_id}/orders.json` payload.
- [x] Implement `/api/webhooks/pod` to capture tracking numbers.
- [x] Build `/admin/orders` protected by Basic Auth (`ADMIN_SECRET_TOKEN`) showing all orders, profit margin (`totalUsd - baseCostUsd`), `podErrorMessage`, and a **"Retry POD Submission"** button calling `/api/admin/retry-pod`.

### Phase 5: Pre-Launch Verification & Go-Live (Day 7)

- [x] Verify the local prototype with `npm run build`, `npx tsc --noEmit`, and the Playwright demo checkout and POD recovery tests.
- [x] Sync all 3 Printify products to Neon (30 S–2XL variants). Prefer back-view covers where present and keep seeded demo products separate from the provider storefront.
- [x] Verify the production build and test PayPal create, capture recovery, amount validation, and webhook signature handling and replay with local PayPal API fixtures.
- [x] Verify real PayPal Sandbox OAuth and order creation from localhost; unapproved capture leaves the order `PENDING`.
- [ ] Approve and capture a Sandbox payment with a Sandbox buyer account; verify `PAID`.
- [ ] Run end-to-end test in PayPal Sandbox + Printify test mode.
- [ ] Configure `.com` domain DNS on Cloudflare -> Deploy to Vercel -> Switch PayPal & Printify env vars to Live.
- [ ] Execute 1 real self-purchase order ($0.01 test item or real sample) to verify live webhook and production submission.
