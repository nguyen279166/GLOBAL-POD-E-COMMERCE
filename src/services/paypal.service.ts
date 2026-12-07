import { z } from "zod";
import { env } from "@/lib/env";
import type { ShippingDetails } from "@/lib/checkout";

const id = z.string().min(1).max(100);
const money = z.object({ currency_code: z.string(), value: z.string().regex(/^\d+(?:\.\d{1,2})?$/) });
const captureFields = z.object({ id, amount: money, final_capture: z.literal(true).optional() });
const capture = captureFields.extend({ status: z.literal("COMPLETED") });
// Some official COMPLETED webhook payloads omit resource.status; the verified event type supplies it.
export const captureEvent = captureFields.extend({ status: z.literal("COMPLETED").optional(), supplementary_data: z.object({ related_ids: z.object({ order_id: id }) }) });
const captureResponse = z.object({
  id, status: z.literal("COMPLETED"), purchase_units: z.array(z.object({
    reference_id: z.string(), payments: z.object({ captures: z.tuple([capture]) }),
  })).length(1),
});

let token: { value: string; expiresAt: number } | undefined;
function baseUrl() { return env().PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com"; }

async function accessToken() {
  if (token && token.expiresAt > Date.now()) return token.value;
  const { NEXT_PUBLIC_PAYPAL_CLIENT_ID: client, PAYPAL_CLIENT_SECRET: secret } = env();
  if (!client || !secret) throw new Error("PayPal credentials are missing.");
  const auth = Buffer.from(`${client}:${secret}`).toString("base64");
  const response = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!response.ok) throw new Error(`PayPal authentication returned HTTP ${response.status}.`);
  const data = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() }).parse(await response.json());
  token = { value: data.access_token, expiresAt: Date.now() + Math.max(0, data.expires_in - 60) * 1000 };
  return token.value;
}

class PayPalHttpError extends Error {
  constructor(readonly status: number, readonly issues: string[]) { super(`PayPal returned HTTP ${status}.`); }
}

async function paypal(path: string, body?: Record<string, unknown> | string, requestId?: string) {
  const bearer = await accessToken();
  const method = body === undefined ? "GET" : "POST";
  const response = await fetch(`${baseUrl()}${path}`, {
    method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(9000),
    headers: { Authorization: `Bearer ${bearer}`, ...(method === "POST" ? { "Content-Type": "application/json", Prefer: "return=representation" } : {}), ...(requestId ? { "PayPal-Request-Id": requestId } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = z.object({ details: z.array(z.object({ issue: z.string() })).optional() }).safeParse(await response.json().catch(() => null));
    throw new PayPalHttpError(response.status, detail.success ? detail.data.details?.map(({ issue }) => issue) ?? [] : []);
  }
  return response.json() as Promise<unknown>;
}

export async function createPayPalOrder(orderNumber: string, total: string, { customer, address }: ShippingDetails) {
  const result = await paypal("/v2/checkout/orders", {
    intent: "CAPTURE",
    payment_source: { paypal: { experience_context: { shipping_preference: "SET_PROVIDED_ADDRESS", user_action: "PAY_NOW" } } },
    purchase_units: [{
      reference_id: orderNumber, custom_id: orderNumber, amount: { currency_code: "USD", value: total },
      shipping: { name: { full_name: customer.name }, address: {
        address_line_1: address.line1, address_line_2: address.line2 || undefined, admin_area_2: address.city,
        admin_area_1: address.state || undefined, postal_code: address.postalCode, country_code: address.countryCode,
      } },
    }],
  }, `c-${orderNumber}`);
  return z.object({ id }).parse(result).id;
}

export async function capturePayPalOrder(paypalOrderId: string, orderNumber: string) {
  const path = `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`;
  let body: unknown;
  try {
    body = await paypal(`${path}/capture`, {}, `p-${orderNumber}`);
  } catch (error) {
    // A completed capture may outlive a timed-out response or the idempotency window.
    if (error instanceof PayPalHttpError && error.status < 500 && !error.issues.includes("ORDER_ALREADY_CAPTURED")) throw error;
    body = await paypal(path);
  }
  const result = captureResponse.parse(body);
  const unit = result.purchase_units[0];
  if (result.id !== paypalOrderId || unit.reference_id !== orderNumber) throw new Error("PayPal order reference mismatch.");
  return unit.payments.captures[0];
}

export async function verifyPayPalWebhook(headers: Headers, rawEvent: string) {
  const webhookId = env().PAYPAL_WEBHOOK_ID;
  if (!webhookId || env().COMMERCE_MODE === "demo") return false;
  const fields = Object.fromEntries(["transmission-id", "transmission-time", "transmission-sig", "cert-url", "auth-algo"].map(
    (key) => [key.replaceAll("-", "_"), headers.get(`paypal-${key}`)],
  ));
  if (Object.values(fields).some((value) => !value)) return false;
  // The route validates the JSON object before calling us. Embed it as-is for signature verification.
  const metadata = JSON.stringify({ ...fields, webhook_id: webhookId });
  const result = await paypal("/v1/notifications/verify-webhook-signature", `${metadata.slice(0, -1)},"webhook_event":${rawEvent}}`);
  return z.object({ verification_status: z.string() }).parse(result).verification_status === "SUCCESS";
}
