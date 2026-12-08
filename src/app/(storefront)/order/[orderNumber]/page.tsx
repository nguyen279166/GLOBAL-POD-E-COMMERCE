import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/db";
import { ORDER_NUMBER_PATTERN } from "@/lib/order-number";
import { formatCents, toCents } from "@/lib/pricing";

export const metadata = { title: "Track order", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
const statusLabel = (status: string) => status.toLowerCase().replaceAll("_", " ");

export default async function OrderPage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ number?: string }> }) {
  const { orderNumber: segment } = await params;
  if (segment === "lookup") {
    const { number } = await searchParams;
    const candidate = typeof number === "string" ? number.trim().toUpperCase() : "";
    if (ORDER_NUMBER_PATTERN.test(candidate)) redirect(`/order/${candidate}`);
    return <section className="shell max-w-xl py-12"><p className="eyebrow text-neutral-600">_ORDER_LOOKUP</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Track your order</h1><p className="mt-3 text-neutral-700">Enter the order number from your confirmation.</p>
      <form className="mt-6 space-y-3" method="get"><Label htmlFor="number">Order number</Label><Input id="number" name="number" required maxLength={28} placeholder="ORD-…" />{number !== undefined && <p role="alert" className="text-sm text-red-800">Enter a valid order number.</p>}<Button type="submit">Look up order</Button></form></section>;
  }
  const orderNumber = segment.toUpperCase();
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) notFound();
  const order = await db().order.findUnique({ where: { orderNumber }, select: { isDemo: true, paymentStatus: true, fulfillmentStatus: true, totalUsd: true, trackingCarrier: true, trackingNumber: true, trackingUrl: true, items: { select: { id: true, quantity: true, unitPriceUsd: true, variant: { select: { color: true, size: true, product: { select: { title: true } } } } } } } });
  if (!order) notFound();
  const tracking = /^https:\/\//i.test(order.trackingUrl ?? "") ? order.trackingUrl : null;
  const fulfillmentLabels: Partial<Record<typeof order.fulfillmentStatus, string>> = {
    UNFULFILLED: "Awaiting fulfillment",
    FAILED_SUBMISSION: "Processing",
    SUBMITTED: order.isDemo ? "Demo fulfillment submitted" : "Sent to our fulfillment partner",
    SHIPPED: "Shipped",
    DELIVERED: "Delivered",
  };
  const fulfillment = fulfillmentLabels[order.fulfillmentStatus] ?? statusLabel(order.fulfillmentStatus);
  return <section className="shell max-w-3xl py-12"><Link className="text-sm underline" href="/order/lookup">← Order lookup</Link><h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Order status</h1><p className="mt-2 break-all font-mono text-sm">{orderNumber}</p>
    <div className="mt-5 flex flex-wrap gap-2"><Badge variant="outline" className="capitalize">Payment: {statusLabel(order.paymentStatus)}</Badge><Badge>{fulfillment}</Badge>{order.isDemo && <Badge variant="secondary">Demo order · no charge</Badge>}</div>
    <ul className="mt-6 divide-y border-y">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-4"><div><p className="font-semibold">{item.variant.product.title} × {item.quantity}</p><p className="text-sm text-neutral-600">{item.variant.color} / {item.variant.size}</p></div><span className="shrink-0">{formatCents(toCents(item.unitPriceUsd) * item.quantity)}</span></li>)}</ul>
    <p className="mt-4 flex justify-between font-bold"><span>Total (USD)</span><span>{formatCents(toCents(order.totalUsd))}</span></p>
    {order.trackingNumber && <div className="mt-5 border p-4"><p className="font-semibold">Tracking: {order.trackingCarrier}</p>{tracking ? <a href={tracking} target="_blank" rel="noreferrer" className="break-all underline">{order.trackingNumber}</a> : <p>{order.trackingNumber}</p>}</div>}
    <p className="mt-5 text-sm text-neutral-600">Anyone with this order number can see this page. Keep it private.</p>
  </section>;
}
