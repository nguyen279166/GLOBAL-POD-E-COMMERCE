import { Resend } from "resend";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatCents, toCents } from "@/lib/pricing";

export async function sendOrderEmail(orderId: string, kind: "confirmation" | "shipped", eventId?: string) {
  const config = env();
  if (config.COMMERCE_MODE === "demo" || !config.RESEND_API_KEY) return;
  const order = await db().order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.isDemo) return;
  const tracking = new URL(`/order/${order.orderNumber}`, config.NEXT_PUBLIC_APP_URL).href;
  const shipped = kind === "shipped";
  const text = shipped
    ? `Hi ${order.customerName},\n\nYour order ${order.orderNumber} has shipped.\n${order.trackingCarrier ?? "Tracking"}: ${order.trackingNumber ?? ""}\n${order.trackingUrl ?? ""}\n\nOrder status: ${tracking}`
    : `Hi ${order.customerName},\n\nThanks for your order ${order.orderNumber}. We received your payment of ${formatCents(toCents(order.totalUsd))}.\n\nOrder status: ${tracking}`;
  const { error } = await new Resend(config.RESEND_API_KEY).emails.send({
    from: config.EMAIL_FROM, to: order.customerEmail,
    subject: `${config.STORE_NAME} — ${shipped ? "Your order shipped" : "Order confirmed"} (${order.orderNumber})`, text,
  }, { idempotencyKey: `${kind}/${order.id}${eventId ? `/${eventId}` : ""}` });
  if (error) throw new Error(`Resend failed: ${error.name}`);
}
