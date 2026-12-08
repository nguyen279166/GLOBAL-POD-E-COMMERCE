import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { printifyPayload } from "../src/services/pod.service";

const origin = "http://127.0.0.1:3191";
const failOrigin = "http://127.0.0.1:3192";
const admin = { authorization: `Basic ${Buffer.from("admin:playwright-admin-password").toString("base64")}` };
const address = { line1: "123 Market Street", city: "San Francisco", state: "CA", postalCode: "94105", countryCode: "US" };
const customer = { name: "Jane Test", email: "playwright@example.com" };
const db = new PrismaClient();

test.afterAll(() => db.$disconnect());

test("mobile storefront: variant price, size chart, persisted cart, shipping tiers, demo checkout and lookup", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: "Shop Drop 001" }).click();
  await expect(page).toHaveURL(/#collection$/);
  await expect(page.getByRole("heading", { name: "The Dev Collection" })).toBeInViewport();
  const collection = page.locator("#collection");
  await expect(collection.getByRole("heading", { level: 3 })).toHaveCount(3);
  await collection.getByRole("link", { name: /Works on My Machine/ }).click();
  const details = page.locator("details").filter({ has: page.locator("summary", { hasText: "Details & Fit" }) });
  await expect(details.locator("p")).toBeHidden();
  await details.locator("summary").click();
  await expect(details.locator("p")).toBeVisible();
  await details.locator("summary").click();
  await page.getByRole("button", { name: "Size chart" }).click();
  await expect(page.getByRole("dialog", { name: "Size chart" })).toBeVisible();
  await page.getByRole("button", { name: "Close size chart" }).click();
  await page.getByRole("button", { name: "White", exact: true }).click();
  await page.getByRole("button", { name: "2XL" }).click();
  await expect(page.getByText("$27.99", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("dialog")).toContainText("$22.01 away");
  await page.getByRole("link", { name: "View full cart" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("$4.99", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect(page.getByText("You've unlocked free shipping.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("White / 2XL")).toBeVisible();
  await page.getByRole("link", { name: "Continue to checkout" }).click();
  await page.getByRole("button", { name: "Confirm shipping address" }).click();
  await expect(page.getByText("Enter a valid two-letter US state code.")).toBeVisible();
  await page.getByLabel("Full name").fill(customer.name);
  await page.getByLabel("Email", { exact: true }).fill(customer.email);
  await page.getByLabel("Street address").fill(address.line1);
  await page.getByLabel("City", { exact: true }).fill(address.city);
  await page.getByLabel("State code").fill(address.state);
  await page.getByLabel("ZIP / postal code").fill(address.postalCode);
  await page.getByRole("button", { name: "Confirm shipping address" }).click();
  await page.getByRole("button", { name: "Place demo order (no charge)" }).click();
  await expect(page).toHaveURL(/\/order\/ORD-[0-9A-F]{24}$/);
  await expect(page.getByText("Payment: paid")).toBeVisible();
  await expect(page.getByText("Demo order · no charge")).toBeVisible();
  await expect(page.getByText(customer.email, { exact: true })).toHaveCount(0);
  const orderNumber = page.url().split("/").at(-1)!;
  await expect.poll(async () => (await db.order.findUnique({ where: { orderNumber } }))?.fulfillmentStatus).toBe("SUBMITTED");
  await page.reload();
  await expect(page.getByText("Demo fulfillment submitted", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Track order", exact: true }).click();
  await page.getByLabel("Order number").fill(orderNumber);
  await page.getByRole("button", { name: "Look up order" }).click();
  await expect(page.getByRole("heading", { name: "Order status" })).toBeVisible();
  await expect(page.getByText("Demo fulfillment submitted", { exact: true })).toBeVisible();
  for (const [href, heading] of [["shipping", "Shipping Policy"], ["refund", "Refund & Return Policy"], ["privacy", "Privacy Policy"], ["terms", "Terms of Service"]]) {
    await page.goto(`/policies/${href}`);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("server owns pricing; duplicate capture is idempotent; only authorized admin can retry paid POD failures", async ({ request }) => {
  const variant = await db.productVariant.findUniqueOrThrow({ where: { sku: "WORKS-ON-MY-MACHINE-BLACK-S" } });
  const created = await request.post(`${failOrigin}/api/checkout/create-order`, { data: { customer, address, acceptedTotalCents: 5497, items: [{ variantId: variant.id, quantity: 2, unitPriceUsd: 0.01 }] } });
  expect(created.ok()).toBeTruthy();
  const { paypalOrderId, orderNumber } = await created.json();
  const capture = () => request.post(`${failOrigin}/api/checkout/capture-order`, { data: { paypalOrderId } });
  for (const response of await Promise.all([capture(), capture()])) expect(await response.json()).toEqual({ success: true, orderNumber });
  await expect.poll(async () => (await db.order.findUnique({ where: { orderNumber } }))?.fulfillmentStatus).toBe("FAILED_SUBMISSION");
  const order = await db.order.findUniqueOrThrow({ where: { orderNumber } });
  expect(order.paymentStatus).toBe("PAID");
  expect(order.subtotalUsd.toFixed(2)).toBe("49.98");
  expect(order.shippingFeeUsd.toFixed(2)).toBe("4.99");
  expect(order.totalUsd.toFixed(2)).toBe("54.97");
  expect(order.podErrorMessage).toContain("Simulated POD failure");
  expect((await request.get("/admin/orders")).status()).toBe(401);
  const adminPage = await request.get("/admin/orders", { headers: admin });
  expect(await adminPage.text()).toContain("Retry POD Submission");
  const retry = (headers: Record<string, string>) => request.post("/api/admin/retry-pod", { headers, data: { orderId: order.id } });
  expect((await retry({ origin })).status()).toBe(401);
  expect((await retry({ ...admin, origin: failOrigin })).status()).toBe(403);
  expect(await (await retry({ ...admin, origin })).json()).toEqual({ success: true, result: "submitted" });
  expect((await retry({ ...admin, origin })).status()).toBe(409);
  const recovered = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  expect(recovered.fulfillmentStatus).toBe("SUBMITTED");
  expect(recovered.podErrorMessage).toBeNull();
  const recoveredAdminPage = await request.get("/admin/orders", { headers: admin });
  expect(await recoveredAdminPage.text()).toContain("Demo fulfillment submitted");
  expect((await request.post("/api/webhooks/pod", { data: { id: "test", type: "order:shipment:created" } })).status()).toBe(401);
  expect((await request.post("/api/webhooks/paypal", { data: { id: "test", event_type: "PAYMENT.CAPTURE.COMPLETED" } })).status()).toBe(401);
});

test("maps the exact Printify payload and supports EU addresses without a state", () => {
  expect(printifyPayload({ orderNumber: "ORD-EXAMPLE", customerName: "Alex", customerEmail: customer.email, shippingAddress: { line1: "Alexanderplatz 1", city: "Berlin", state: "", postalCode: "10178", countryCode: "DE" }, items: [{ quantity: 2, variant: { providerProductId: "test-id", providerVariantId: "12345" } }] })).toEqual({
    external_id: "ORD-EXAMPLE", label: "ORD-EXAMPLE", line_items: [{ product_id: "test-id", variant_id: 12345, quantity: 2 }],
    shipping_method: 1, is_printify_express: false, is_economy_shipping: false, send_shipping_notification: false,
    address_to: { first_name: "Alex", last_name: "Customer", email: customer.email, phone: "0000000000", country: "DE", region: "", address1: "Alexanderplatz 1", address2: "", city: "Berlin", zip: "10178" },
  });
});
