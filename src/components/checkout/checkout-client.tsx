"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OrderSummary } from "@/components/storefront/order-summary";
import { ShippingForm } from "./shipping-form";
import { PayPalButtonWrapper } from "./paypal-button-wrapper";
import type { ShippingDetails } from "@/lib/checkout";
import { cartSubtotal, useCart } from "@/store/cart.store";
import { formatCents, shippingCents } from "@/lib/pricing";

class CheckoutError extends Error {
  constructor(readonly message: string, readonly prices?: { variantId: string; priceCents: number }[]) { super(message); }
}

async function post<T>(path: string, data: unknown): Promise<T> {
  const response = await fetch(`/api/checkout/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new CheckoutError(payload?.error ?? "Checkout is temporarily unavailable. Please try again.", payload?.prices);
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
      const subtotal = cartSubtotal(items);
      const data = await post<{ paypalOrderId: string; orderNumber: string }>("create-order", { ...details, acceptedTotalCents: subtotal + shippingCents(subtotal), items: items.map(({ variantId, quantity }) => ({ variantId, quantity })) });
      setOrderNumber(data.orderNumber);
      return data.paypalOrderId;
    } catch (error) {
      if (error instanceof CheckoutError && error.prices) {
        useCart.getState().updatePrices(error.prices);
        setDetails(null);
        lock.current = false;
        setBusy(false);
      }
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
  return <section className="shell py-10 sm:py-15">
    <p className="eyebrow text-neutral-600">_CHECKOUT</p>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Checkout</h1>
    {items.length > 0 && (
      <ol aria-label="Checkout progress" className="mt-5 flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.14em]">
        <li aria-current={details ? undefined : "step"} className={`inline-flex items-center gap-2 ${details ? "text-neutral-600" : "font-semibold text-neutral-950"}`}>
          <span className={`inline-flex size-5 items-center justify-center border ${details ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-950 text-neutral-950"}`}>1</span>
          Shipping
        </li>
        <li aria-hidden="true" className="text-neutral-400">—</li>
        <li aria-current={details ? "step" : undefined} className={`inline-flex items-center gap-2 ${details ? "font-semibold text-neutral-950" : "text-neutral-600"}`}>
          <span className={`inline-flex size-5 items-center justify-center border ${details ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-400 text-neutral-600"}`}>2</span>
          Payment
        </li>
      </ol>
    )}
    {isDemo && <p className="mt-4 border bg-lime-50 p-3 text-sm">Demo checkout: no money is charged, no emails are sent, and no product is printed.</p>}
    {!items.length ? <p className="mt-5">{verifying ? "Opening your order…" : <>Your cart is empty. <Link className="underline" href="/#collection">Shop developer tees.</Link></>}</p> : <div className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <ShippingForm details={details} busy={busy || verifying} onConfirm={(shipping) => { setDetails(shipping); setError(""); }} onEdit={() => { setDetails(null); setError(""); }} />
      <OrderSummary subtotal={cartSubtotal(items)}>
        <ul className="mb-5 space-y-2 border-y py-3 text-sm">{items.map((item) => <li key={item.variantId} className="flex justify-between gap-3"><span>{item.title} · {item.color} / {item.size} × {item.quantity}</span><span>{formatCents(item.priceCents * item.quantity)}</span></li>)}</ul>
        <p className="mb-3 text-sm text-neutral-700">{isDemo ? "Demo checkout does not charge you. " : "Payment opens in PayPal. "}Review our <Link className="underline" href="/policies/shipping" target="_blank" rel="noopener noreferrer">shipping</Link>, <Link className="underline" href="/policies/refund" target="_blank" rel="noopener noreferrer">returns</Link> and <Link className="underline" href="/policies/privacy" target="_blank" rel="noopener noreferrer">privacy</Link> policies (open in new tabs).</p>
        {details && !verifying ? <PayPalButtonWrapper isDemo={isDemo} clientId={clientId} busy={busy} create={create} capture={capture} fail={(message) => setError(failure.current || message)} finish={finish} /> : <p className="text-sm text-neutral-700">{verifying ? "Verifying your payment. Check order status before attempting another payment." : "Confirm your shipping address to continue to payment."}</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
        {orderNumber && (error || verifying) && <Link className="mt-2 inline-block text-sm underline" href={`/order/${orderNumber}`}>Check order status</Link>}
      </OrderSummary>
    </div>}
  </section>;
}
