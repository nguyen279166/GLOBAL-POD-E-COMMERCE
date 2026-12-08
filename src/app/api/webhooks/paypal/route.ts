import { z } from "zod";
import { boundedText, eventEnvelope, errorJson } from "@/lib/http";
import { afterPayment, markPaid } from "@/lib/order-payment";
import { captureEvent, verifyPayPalWebhook } from "@/services/paypal.service";
import { processWebhook } from "@/lib/webhooks";

const schema = eventEnvelope.extend({ event_type: z.string().min(1).max(100), resource: z.unknown().optional() });

export async function POST(request: Request) {
  const rawBody = await boundedText(request, 131_072);
  if (rawBody === null) return errorJson("Invalid or oversized webhook body.", 400);
  let body;
  try { body = JSON.parse(rawBody); } catch { return errorJson("Invalid webhook JSON.", 400); }
  const event = schema.safeParse(body);
  if (!event.success) return errorJson("Invalid webhook event.", 400);
  try {
    if (!await verifyPayPalWebhook(request.headers, rawBody)) return errorJson("Invalid webhook signature.", 401);
    const { id, event_type, resource } = event.data;
    const proof = event_type === "PAYMENT.CAPTURE.COMPLETED" ? captureEvent.safeParse(resource) : null;
    if (proof && !proof.success) return errorJson("Invalid capture data.", 400);
    const paid = await processWebhook("PAYPAL", id, event_type, async (tx) => {
      if (!proof?.success) return null;
      const result = await markPaid(tx, proof.data.supplementary_data.related_ids.order_id, proof.data, false);
      if (!result) throw new Error("Capture has no matching payable order.");
      return result;
    });
    if (paid?.newlyPaid) afterPayment(paid.order.id);
    return Response.json({ received: true });
  } catch (error) {
    console.error("PayPal webhook processing failed", event.data.id, error instanceof Error ? error.name : "Unknown error");
    return errorJson("Webhook processing failed.", 503);
  }
}
