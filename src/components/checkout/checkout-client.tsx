"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OrderSummary } from "@/components/storefront/order-summary";
import { ShippingForm } from "./shipping-form";
import { PayPalButtonWrapper } from "./paypal-button-wrapper";
import type { ShippingDetails } from "@/lib/checkout";
import { cartSubtotal, useCart } from "@/store/cart.store";
import { formatCents } from "@/lib/pricing";

async function post<T>(path: string, data: unknown): Promise<T> {
  const response = await fetch(`/api/checkout/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "Checkout request failed.");
  return payload;
}

export function CheckoutClient({ isDemo, clientId }: { isDemo: boolean; clientId?: string }) {
  const router = useRouter();
  const items = useCart((state) => state.items);
  const clear = useCart((state) => state.clear);
  const [details, setDetails] = useState<ShippingDetails | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [verifying, setVerifying] = useState(false);
  const lock = useRef(false);
  const failure = useRef("");
  const create = async () => {
    if (!details || lock.current) throw new Error("Checkout already in progress or address missing.");
    lock.current = true;
    setBusy(true);
    setError("");
    setOrderNumber("");
    failure.current = "";
    try {
      const data = await post<{ paypalOrderId: string; orderNumber: string }>("create-order", { ...details, items: useCart.getState().items.map(({ variantId, quantity }) => ({ variantId, quantity })) });
      setOrderNumber(data.orderNumber);
      return data.paypalOrderId;
    } catch (error) {
      failure.current = error instanceof Error ? error.message : "Unable to create order.";
      setError(failure.current);
      throw error;
    }
  };
  const capture = async (paypalOrderId: string) => {
    setVerifying(true);
    const data = await post<{ success: true; orderNumber: string }>("capture-order", { paypalOrderId });
    clear();
    router.replace(`/order/${data.orderNumber}`);
  };
  const finish = () => { lock.current = false; setBusy(false); };
  return <section className="shell py-10 sm:py-15"><h1 className="text-4xl font-black tracking-tight">Checkout</h1>
    {isDemo && <p className="mt-4 border bg-lime-50 p-3 text-sm">Demo checkout: no money is charged, no emails are sent, and no product is printed.</p>}
    {!items.length ? <p className="mt-5">{verifying ? "Opening your order…" : <>Your cart is empty. <Link className="underline" href="/#collection">Shop developer tees.</Link></>}</p> : <div className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <ShippingForm details={details} busy={busy || verifying} onConfirm={setDetails} onEdit={() => { setDetails(null); setError(""); }} />
      <OrderSummary subtotal={cartSubtotal(items)}>
        <ul className="mb-5 space-y-2 border-y py-3 text-sm">{items.map((item) => <li key={item.variantId} className="flex justify-between gap-3"><span>{item.title} · {item.color} / {item.size} × {item.quantity}</span><span>{formatCents(item.priceCents * item.quantity)}</span></li>)}</ul>
        {details && !verifying ? <PayPalButtonWrapper isDemo={isDemo} clientId={clientId} busy={busy} create={create} capture={capture} fail={(message) => setError(failure.current || message)} finish={finish} /> : <p className="text-sm text-neutral-700">{verifying ? "Verifying your payment. Check order status before attempting another payment." : "Confirm your shipping address to continue to payment."}</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
        {orderNumber && (error || verifying) && <Link className="mt-2 inline-block text-sm underline" href={`/order/${orderNumber}`}>Check order status</Link>}
      </OrderSummary>
    </div>}
  </section>;
}
