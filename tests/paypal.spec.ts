import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const base = "http://127.0.0.1:3193";
const namespace = randomUUID();
const sku = `PRINTIFY-${namespace}-12345`;
let variantId: string;
let productId: string;
const created: string[] = [];
const events: string[] = [];

test.beforeAll(async () => {
  const product = await db.product.create({ data: {
    slug: `paypal-test-${namespace}`, title: "PayPal fixture tee", description: "Test only", images: [], sizeChartJson: [],
    variants: { create: { sku, providerProductId: namespace, providerVariantId: 12345, color: "Black", colorHex: "#000000", size: "S", priceUsd: "24.99", baseCostUsd: "13.25" } },
  }, include: { variants: true } });
  variantId = product.variants[0].id;
  productId = product.id;
});

test.afterAll(async () => {
  await db.webhookLog.deleteMany({ where: { eventId: { in: events } } });
  if (variantId) await db.orderItem.deleteMany({ where: { variantId } });
  await db.order.deleteMany({ where: { orderNumber: { in: created } } });
  if (productId) {
    await db.productVariant.delete({ where: { id: variantId } });
    await db.product.delete({ where: { id: productId } });
  }
  await db.$disconnect();
});

const address = { line1: "123 Market Street", city: "San Francisco", state: "CA", postalCode: "94105", countryCode: "US" };
const germanAddress = { line1: "Alexanderplatz 1", city: "Berlin", state: "", postalCode: "10178", countryCode: "DE" };

test("provider checkout uses server pricing and handles capture, recovery and signed webhook replay", async ({ request }) => {
  const create = async (name: string, destination = address) => {
    const response = await request.post(`${base}/api/checkout/create-order`, { data: { customer: { name, email: "sandbox@example.com" }, address: destination, acceptedTotalCents: 5497, items: [{ variantId, quantity: 2, price: "0.01" }] } });
    expect(response.status()).toBe(200);
    const order: { orderNumber: string; paypalOrderId: string } = await response.json();
    created.push(order.orderNumber);
    const stored = await db.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } });
    expect(stored.paymentStatus).toBe("PENDING");
    expect(stored.totalUsd.toFixed(2)).toBe("54.97");
    expect(stored.shippingAddress).toMatchObject(destination);
    return order;
  };
  const capture = (paypalOrderId: string) => request.post(`${base}/api/checkout/capture-order`, { data: { paypalOrderId } });
  for (const name of ["Direct Capture", "Recover Capture"]) {
    const { paypalOrderId, orderNumber } = await create(name, name === "Recover Capture" ? germanAddress : address);
    for (let i = 0; i < 2; i++) expect(await (await capture(paypalOrderId)).json()).toEqual({ success: true, orderNumber });
    const stored = await db.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(stored.paypalCaptureId).toBe(`CAP${paypalOrderId}`);
    expect(stored.fulfillmentStatus).toBe("UNFULFILLED");
  }
  const wrong = await create("Wrong Amount");
  expect((await capture(wrong.paypalOrderId)).status()).toBe(502);
  expect((await db.order.findUniqueOrThrow({ where: { orderNumber: wrong.orderNumber } })).paymentStatus).toBe("PENDING");

  const { paypalOrderId, orderNumber } = await create("Webhook Capture");
  const id = `WH-${namespace}`;
  events.push(`PAYPAL:${id}`);
  const event = { id, event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { id: `CAP${paypalOrderId}`, final_capture: true, amount: { value: "54.97", currency_code: "USD" }, supplementary_data: { related_ids: { order_id: paypalOrderId } } } };
  const webhook = (signature: string) => request.post(`${base}/api/webhooks/paypal`, { data: JSON.stringify(event, null, 2), headers: {
    "content-type": "application/json",
    "paypal-transmission-id": "test-transmission", "paypal-transmission-time": "2026-12-06T00:00:00Z", "paypal-transmission-sig": signature,
    "paypal-auth-algo": "SHA256withRSA", "paypal-cert-url": "https://api-m.sandbox.paypal.com/v1/notifications/certs/fixture",
  } });
  expect((await webhook("fixture-invalid")).status()).toBe(401);
  expect((await db.order.findUniqueOrThrow({ where: { orderNumber } })).paymentStatus).toBe("PENDING");
  for (const response of await Promise.all([webhook("fixture-valid"), webhook("fixture-valid")])) expect(response.status()).toBe(200);
  expect(await db.webhookLog.count({ where: { eventId: `PAYPAL:${id}`, processed: true } })).toBe(1);
  const receipt = await db.webhookLog.findUniqueOrThrow({ where: { eventId: `PAYPAL:${id}` } });
  expect(receipt.payload).toEqual({});
  const paid = await db.order.findUniqueOrThrow({ where: { orderNumber } });
  expect(paid.paymentStatus).toBe("PAID");
  expect(paid.fulfillmentStatus).toBe("UNFULFILLED");
  expect(paid.paypalCaptureId).toBe(`CAP${paypalOrderId}`);
  expect(await (await capture(paypalOrderId)).json()).toEqual({ success: true, orderNumber });
});

test("order tracking distinguishes provider submission from shipment", async ({ page }) => {
  const orderNumber = `ORD-${randomUUID().replaceAll("-", "").slice(0, 24).toUpperCase()}`;
  created.push(orderNumber);
  await db.order.create({ data: {
    orderNumber, customerName: "Tracking fixture", customerEmail: "tracking@example.com", shippingAddress: address,
    subtotalUsd: "24.99", shippingFeeUsd: "4.99", totalUsd: "29.98", isDemo: false,
    paymentStatus: "PAID", fulfillmentStatus: "SUBMITTED",
    items: { create: { variantId, quantity: 1, unitPriceUsd: "24.99", baseCostUsd: "13.25" } },
  } });
  await page.goto(`${base}/order/${orderNumber}`);
  await expect(page.getByText("Sent to our fulfillment partner", { exact: true })).toBeVisible();
  await expect(page.getByText("Shipped", { exact: true })).toHaveCount(0);
});
