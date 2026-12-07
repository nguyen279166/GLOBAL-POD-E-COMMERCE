import { checkoutSchema } from "@/lib/checkout";
import { db } from "@/lib/db";
import { env, shouldSubmitToPrintify } from "@/lib/env";
import { allowCheckout, errorJson, isLocalPayPalSandbox, requestJson } from "@/lib/http";
import { generateOrderNumber } from "@/lib/order-number";
import { shippingCents, toCents, usd } from "@/lib/pricing";
import { createPayPalOrder } from "@/services/paypal.service";

export async function POST(request: Request) {
  if (!allowCheckout(request)) return errorJson("Demo checkout is local only.", 403);
  const parsed = await requestJson(request, checkoutSchema);
  if (!parsed?.success) return errorJson(parsed?.error.issues[0]?.message ?? "Invalid checkout request.", 400);
  const { items, customer, address } = parsed.data;
  const config = env();
  const isDemo = config.COMMERCE_MODE === "demo";
  if (!isDemo && (!config.NEXT_PUBLIC_PAYPAL_CLIENT_ID || !config.PAYPAL_CLIENT_SECRET || (!config.PAYPAL_WEBHOOK_ID && !isLocalPayPalSandbox(request)) || (shouldSubmitToPrintify() && (!config.PRINTIFY_API_TOKEN || !config.PRINTIFY_SHOP_ID || !config.PRINTIFY_WEBHOOK_SECRET)))) return errorJson("Provider checkout is not configured.", 503);

  try {
    const variants = await db().productVariant.findMany({ where: { id: { in: items.map((item) => item.variantId) }, inStock: true, product: { isActive: true } } });
    if (variants.length !== items.length) return errorJson("One or more items are no longer available.", 409);
    if (!isDemo && variants.some(({ sku, providerProductId, providerVariantId }) => !providerProductId || providerVariantId <= 0 || sku !== `PRINTIFY-${providerProductId}-${providerVariantId}`)) {
      return errorJson("One or more items are not in the synced catalog. Please select them again from the shop.", 409);
    }
    const byId = new Map(variants.map((variant) => [variant.id, variant]));
    const lines = items.map((item) => {
      const variant = byId.get(item.variantId)!;
      return { ...item, unitPriceUsd: variant.priceUsd, baseCostUsd: variant.baseCostUsd };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.quantity * toCents(line.unitPriceUsd), 0);
    const shipping = shippingCents(subtotal);
    const total = usd(subtotal + shipping);
    const orderNumber = generateOrderNumber();
    const order = await db().order.create({ data: {
      orderNumber, customerName: customer.name, customerEmail: customer.email, shippingAddress: address,
      subtotalUsd: usd(subtotal), shippingFeeUsd: usd(shipping), totalUsd: total, isDemo,
      items: { create: lines },
    } });
    try {
      const paypalOrderId = isDemo ? `DEMO-${order.id}` : await createPayPalOrder(orderNumber, total, { customer, address });
      await db().order.update({ where: { id: order.id }, data: { paypalOrderId } });
      return Response.json({ paypalOrderId, orderNumber });
    } catch (error) {
      await db().order.updateMany({ where: { id: order.id, paypalOrderId: null }, data: { paymentStatus: "FAILED" } });
      throw error;
    }
  } catch (error) {
    console.error("Create order failed", error instanceof Error ? error.name : "Unknown error");
    return errorJson("Unable to start checkout. Please try again.", 502);
  }
}
