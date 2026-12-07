"use client";

import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from "@paypal/react-paypal-js";
import { Button } from "@/components/ui/button";

function Controls({ create, capture, fail, finish }: { create: () => Promise<string>; capture: (id: string) => Promise<void>; fail: (message: string) => void; finish: () => void }) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();
  return <>
    {isPending && <p role="status" className="text-sm">Loading PayPal…</p>}
    {isRejected && <p role="alert" className="text-sm text-red-800">PayPal could not load. Refresh to try again.</p>}
    <PayPalButtons fundingSource="paypal" style={{ layout: "vertical", label: "pay", shape: "rect" }} createOrder={create} onApprove={async ({ orderID }) => { try { await capture(orderID); } catch (error) { fail(error instanceof Error ? error.message : "Payment verification failed."); } finally { finish(); } }} onCancel={finish} onError={() => { fail("PayPal could not complete the request. Check the order status if you already approved payment."); finish(); }} />
  </>;
}

export function PayPalButtonWrapper({ isDemo, clientId, busy, create, capture, fail, finish }: { isDemo: boolean; clientId?: string; busy: boolean; create: () => Promise<string>; capture: (id: string) => Promise<void>; fail: (message: string) => void; finish: () => void }) {
  if (isDemo) return <Button size="lg" className="w-full" disabled={busy} onClick={async () => {
    try { await capture(await create()); } catch (error) { fail(error instanceof Error ? error.message : "Demo checkout failed."); } finally { finish(); }
  }}>{busy ? "Processing…" : "Place demo order (no charge)"}</Button>;
  if (!clientId) return <p role="alert" className="text-sm text-neutral-700">PayPal checkout is not configured.</p>;
  return <PayPalScriptProvider options={{ clientId, currency: "USD", intent: "capture", components: "buttons" }}><Controls create={create} capture={capture} fail={fail} finish={finish} /></PayPalScriptProvider>;
}
