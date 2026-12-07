# STACKWEAR — POD storefront prototype

A Next.js 15 / TypeScript / Tailwind / shadcn/ui storefront for developer tees, backed by Prisma and PostgreSQL. Demo orders exercise pricing, payment state, and fulfillment without calling providers.

## Run locally (PowerShell)

Requires Node.js 22+, npm and Docker Desktop (or your own PostgreSQL instance).

```powershell
npm ci
Copy-Item .env.example .env   # Skip if .env already exists
docker compose up -d --wait
npm run db:push
npm run db:seed
npm run dev
```

Open <http://localhost:3000>. Add a tee, confirm a shipping address, then select **Place demo order (no charge)**. Example address: 123 Market Street, San Francisco, CA 94105, US. To enable `/admin/orders`, set a unique `ADMIN_SECRET_TOKEN` in `.env`, restart the app, and log in as `admin` with that password. The included DB credentials are for local use only.

- Cart is persisted in browser storage. Checkout calculates prices from PostgreSQL: $4.99 standard shipping below $50 in merchandise, free at $50 and above.
- Seed creates 3 products, each with 2 colors and 5 sizes (30 variants), and is safe to repeat without overwriting custom SKU mappings. S–XL are $24.99 and 2XL is $27.99. Images are local SVG mockups.
- To simulate a fulfillment failure, set `DEMO_POD_FAIL="true"` and restart. Place a demo order; the payment remains `PAID` and the admin shows `FAILED_SUBMISSION`. Set it back to `false`, restart, and select **Retry POD Submission**. The demo never sends email or contacts PayPal or Printify. Keep demo bound to loopback with no public proxy/tunnel.
- Order lookup numbers use 96 random bits rather than the short sample in the spec. The public lookup does not disclose the customer's name, email or address; keep the lookup link private.

## Verify

Use the seeded local DB. Playwright uses the local Docker database by default (or a loopback `TEST_DATABASE_URL`), not the `DATABASE_URL` from `.env`. It starts the production build on ports 3191 and 3192 for demo checkout and POD recovery, and on 3193 for provider checkout with a local PayPal fixture. The fixture does not contact PayPal, Printify, or Resend.

```powershell
npm run typecheck
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

## Sync the Printify catalog to Neon

Set `DATABASE_URL` to the target Neon PostgreSQL database (`sslmode=require`) and configure `PRINTIFY_API_TOKEN` and `PRINTIFY_SHOP_ID` in `.env`. The target database must already have the Prisma schema (`npm run db:push` for a new staging database).

```powershell
npm run db:preview-printify  # Read Printify; do not write to Neon
npx tsx prisma/sync-printify.ts  # Import or refresh the shop's products in Neon
```

The sync reads all pages and imports titles, plain-text descriptions, current mockups, and enabled S–2XL variants with retail and base cost in USD. A back-view mockup is the cover when Printify supplies one; otherwise the Printify default stays first. Unavailable variants are marked out of stock. Reruns update the same records by Printify IDs without touching the seeded demo products. In `provider` mode only synced listings can be purchased. Review the preview before each import: the number of real products depends on the configured shop.

## Try PayPal Sandbox on localhost

Set the Sandbox Client ID and Secret in `.env`, then set `COMMERCE_MODE=provider`, `PAYPAL_MODE=sandbox`, `PAYPAL_WEBHOOK_ID=` and `PAYPAL_SANDBOX_PRINTIFY=false` in `.env.development.local`. Use a test database and a loopback `NEXT_PUBLIC_APP_URL`. Start `npm run dev`, add a synced product to the cart, confirm shipping, and approve with a Sandbox **buyer** account. After approval, the checkout page calls capture directly. A webhook is not required for this loopback development test; keep the browser open through the order confirmation. Webhook delivery still needs a registered public HTTPS endpoint.

## Connect providers on staging

| Settings | Values |
| --- | --- |
| `DATABASE_URL` | PostgreSQL URI (e.g. Supabase/Neon, with `sslmode=require` for hosted DB). Use a throwaway staging DB for sandbox orders. |
| `COMMERCE_MODE`, `NEXT_PUBLIC_APP_URL` | `provider` and the canonical HTTPS origin. Admin retry requires the browser Origin to match it. |
| `ADMIN_SECRET_TOKEN` | A unique strong password. Basic Auth should only be used over HTTPS outside localhost. |
| `PAYPAL_MODE`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | Start with `sandbox` and the same Sandbox REST app for the credentials and webhook. Register `POST /api/webhooks/paypal` for `PAYMENT.CAPTURE.COMPLETED`. Never put the secret under a `NEXT_PUBLIC_` key. |
| `POD_PROVIDER`, `PRINTIFY_API_TOKEN`, `PRINTIFY_SHOP_ID`, `PRINTIFY_WEBHOOK_SECRET` | `printify`, shop ID and token, plus the secret supplied when registering `POST /api/webhooks/pod` for `order:shipment:created`. Run the catalog sync instead of editing demo SKUs. |
| `PAYPAL_SANDBOX_PRINTIFY` | Keep `false` (the default) for payment-only Sandbox tests. Set `true` only for intentional end-to-end testing against a separate Printify test shop with manual approval. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional for testing; set the API key and an address on your verified sending domain to enable order and shipping emails. |
| `STORE_NAME`, `SUPPORT_EMAIL`, `STORE_DOMAIN` | Branding/contact details used in policies, footer and emails. Policy text is rendered from `POLICY_TEMPLATES.md`. |

To test Sandbox webhook delivery, deploy to a public HTTPS staging URL, register the PayPal webhook on the same Sandbox REST app, and approve a purchase with a Sandbox buyer account. Confirm the order becomes `PAID`, PayPal reports a successful `PAYMENT.CAPTURE.COMPLETED` delivery, and resending that event does not duplicate processing. Use an actual Sandbox order: PayPal's simulator events do not work with the postback signature verification used here. Do not reuse the Sandbox order database for live payments.

The Printify adapter uses the official `https://api.printify.com` REST host with the path and JSON in `PRINTIFY_PAYLOADS.md`. The app creates the Printify order but does not call a separate send-to-production endpoint. Verify the shop's approval settings before testing: **PayPal Sandbox does not make Printify orders synthetic**.

This is not a live store: real provider E2E, a durable queue for post-payment work and email retries, multi-parcel tracking, tax/VAT handling and legal review are not included. The policy template includes worldwide estimates, while prototype checkout ships only to the countries in the form. Review those lists and the product claims before launch.
