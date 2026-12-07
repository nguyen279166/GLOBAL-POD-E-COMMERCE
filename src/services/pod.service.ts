import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { addressSchema } from "@/lib/checkout";
import { db } from "@/lib/db";
import { env, shouldSubmitToPrintify } from "@/lib/env";

type ProviderOrder = {
  orderNumber: string; customerName: string; customerEmail: string; shippingAddress: unknown;
  items: { quantity: number; variant: { providerProductId: string; providerVariantId: number | string } }[];
};

export function printifyPayload(order: ProviderOrder) {
  const a = addressSchema.parse(order.shippingAddress);
  const [first, ...last] = order.customerName.trim().split(/\s+/);
  return {
    external_id: order.orderNumber, label: order.orderNumber,
    line_items: order.items.map(({ quantity, variant }) => ({ product_id: variant.providerProductId, variant_id: Number(variant.providerVariantId), quantity })),
    shipping_method: 1, is_printify_express: false, is_economy_shipping: false, send_shipping_notification: false,
    address_to: { first_name: first, last_name: last.join(" ") || "Customer", email: order.customerEmail, phone: "0000000000", country: a.countryCode, region: a.state, address1: a.line1, address2: a.line2 ?? "", city: a.city, zip: a.postalCode },
  };
}

async function sendToPrintify(order: ProviderOrder) {
  const { PRINTIFY_API_TOKEN: token, PRINTIFY_SHOP_ID: shop } = env();
  if (!token || !shop) throw new Error("Printify token or shop ID is not configured.");
  const payload = printifyPayload(order);
  if (payload.line_items.some(({ product_id, variant_id }) => !product_id || product_id.startsWith("demo-") || !Number.isSafeInteger(variant_id) || variant_id < 1)) {
    throw new Error("Map all ordered SKUs to real Printify product and variant IDs.");
  }
  // The current official REST host is api.printify.com (same path and payload as the spec).
  const response = await fetch(`https://api.printify.com/v1/shops/${shop}/orders.json`, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json;charset=utf-8", "User-Agent": "NodeJS-POD-Storefront" },
    body: JSON.stringify(payload),
  });
  const id = z.object({ id: z.string().min(1).max(100) });
  if (response.status === 409) {
    const existing = z.object({ order: id.extend({ external_id: z.literal(order.orderNumber) }) }).safeParse(await response.json());
    if (existing.success) return existing.data.order.id;
  }
  if (!response.ok) throw new Error(`Printify order submission returned HTTP ${response.status}. Check the shop, product mapping, and shipping address.`);
  return id.parse(await response.json()).id;
}

export async function submitOrderToPOD(orderId: string) {
  if (env().COMMERCE_MODE === "provider" && !shouldSubmitToPrintify()) return "not-claimed";
  const started = new Date();
  const claim = await db().order.updateMany({
    where: { id: orderId, paymentStatus: "PAID", podOrderId: null, fulfillmentStatus: { in: ["UNFULFILLED", "FAILED_SUBMISSION"] }, OR: [{ podAttemptStartedAt: null }, { podAttemptStartedAt: { lt: new Date(started.getTime() - 60000) } }] },
    data: { podAttemptStartedAt: started },
  });
  if (!claim.count) return "not-claimed";
  const where = { id: orderId, podAttemptStartedAt: started };
  try {
    const order = await db().order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { include: { variant: true } } } });
    if (order.isDemo !== (env().COMMERCE_MODE === "demo")) throw new Error("Order is from a different commerce mode.");
    if (order.isDemo && env().DEMO_POD_FAIL) throw new Error("Simulated POD failure. Set DEMO_POD_FAIL=false and restart to retry.");
    const podOrderId = order.isDemo ? `demo-${order.id}` : await sendToPrintify(order);
    await db().order.updateMany({ where, data: { podOrderId, fulfillmentStatus: "SUBMITTED", podErrorMessage: null, podAttemptStartedAt: null } });
    return "submitted";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected POD error.";
    await db().order.updateMany({ where, data: { fulfillmentStatus: "FAILED_SUBMISSION", podErrorMessage: message.slice(0, 1000), podAttemptStartedAt: null } });
    return "failed";
  }
}

export function verifyPrintifyWebhook(rawBody: string, header: string | null) {
  const { PRINTIFY_WEBHOOK_SECRET: secret, COMMERCE_MODE } = env();
  if (!secret || COMMERCE_MODE === "demo" || !header || !/^sha256=[\da-f]{64}$/i.test(header)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(rawBody).digest(), Buffer.from(header.slice(7), "hex"));
}

export const shipmentSchema = z.object({
  resource: z.object({ id: z.string().min(1).max(100), data: z.object({ shop_id: z.union([z.string(), z.number()]), carrier: z.object({
    code: z.string().min(1).max(80), tracking_number: z.string().min(1).max(150), tracking_url: z.url({ protocol: /^https?$/ }).max(2000),
  }) }) }),
});
