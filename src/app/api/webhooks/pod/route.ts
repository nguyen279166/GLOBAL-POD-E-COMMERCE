import { after } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { boundedText, eventEnvelope, errorJson } from "@/lib/http";
import { processWebhook } from "@/lib/webhooks";
import { sendOrderEmail } from "@/services/email.service";
import { shipmentSchema, verifyPrintifyWebhook } from "@/services/pod.service";

const schema = eventEnvelope.extend({ type: z.string().min(1).max(100) });

export async function POST(request: Request) {
  const raw = await boundedText(request, 131_072);
  if (raw === null) return errorJson("Invalid or oversized webhook body.", 400);
  if (!verifyPrintifyWebhook(raw, request.headers.get("x-pfy-signature"))) return errorJson("Invalid webhook signature.", 401);
  let body;
  try { body = JSON.parse(raw); } catch { return errorJson("Invalid webhook JSON.", 400); }
  const event = schema.safeParse(body);
  if (!event.success) return errorJson("Invalid webhook event.", 400);
  const { id, type } = event.data;
  const shipment = type === "order:shipment:created" ? shipmentSchema.safeParse(body) : null;
  if (shipment && (!shipment.success || String(shipment.data.resource.data.shop_id) !== env().PRINTIFY_SHOP_ID)) return errorJson("Invalid shipment or shop ID.", 400);

  try {
    const orderId = await processWebhook("POD", id, type, async (tx) => {
      if (!shipment?.success) return null;
      const { resource } = shipment.data;
      const order = await tx.order.findUnique({ where: { podOrderId: resource.id } });
      if (!order || order.isDemo || order.paymentStatus !== "PAID") throw new Error("Shipment has no matching order yet.");
      if (order.fulfillmentStatus === "DELIVERED") return null;
      const { code, tracking_number, tracking_url } = resource.data.carrier;
      await tx.order.update({ where: { id: order.id }, data: { fulfillmentStatus: "SHIPPED", trackingCarrier: code, trackingNumber: tracking_number, trackingUrl: tracking_url } });
      return order.id;
    });
    if (orderId) after(async () => {
      try { await sendOrderEmail(orderId, "shipped", id); } catch { console.error("Shipment email failed", orderId); }
    });
    return Response.json({ received: true });
  } catch {
    return errorJson("Webhook processing failed.", 503);
  }
}
