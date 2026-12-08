import { captureSchema } from "@/lib/checkout";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { allowCheckout, errorJson, isStorefrontRequest, requestJson } from "@/lib/http";
import { afterPayment, markPaid } from "@/lib/order-payment";
import { capturePayPalOrder } from "@/services/paypal.service";

export async function POST(request: Request) {
  if (!allowCheckout(request)) return errorJson("Demo checkout is local only.", 403);
  if (!isStorefrontRequest(request)) return errorJson("Checkout must be opened from this store.", 403);
  const parsed = await requestJson(request, captureSchema);
  if (!parsed?.success) return errorJson("Invalid PayPal order ID.", 400);
  const { paypalOrderId } = parsed.data;
  const isDemo = env().COMMERCE_MODE === "demo";
  const order = await db().order.findUnique({ where: { paypalOrderId } });
  if (!order || order.isDemo !== isDemo) return errorJson("Order not found.", 404);
  const success = () => Response.json({ success: true, orderNumber: order.orderNumber }, { headers: { "Cache-Control": "no-store" } });
  if (order.paymentStatus === "PAID") return success();
  if (order.paymentStatus !== "PENDING") return errorJson("Order cannot be captured.", 409);

  try {
    const proof = isDemo ? { id: `DEMO-CAPTURE-${order.id}`, amount: { currency_code: "USD", value: order.totalUsd.toFixed(2) } } : await capturePayPalOrder(paypalOrderId, order.orderNumber);
    const result = await db().$transaction((tx) => markPaid(tx, paypalOrderId, proof, isDemo));
    if (!result) return errorJson("Could not match payment to this order.", 409);
    if (result.newlyPaid) afterPayment(order.id);
    return success();
  } catch {
    const latest = await db().order.findUnique({ where: { id: order.id }, select: { paymentStatus: true } });
    if (latest?.paymentStatus === "PAID") return success();
    return errorJson("Payment could not be verified yet. Check your order status before trying again.", 502);
  }
}
