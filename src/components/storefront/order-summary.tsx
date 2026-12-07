import { formatCents, shippingCents } from "@/lib/pricing";

export function OrderSummary({ subtotal, children }: { subtotal: number; children?: React.ReactNode }) {
  const shipping = shippingCents(subtotal);
  return <aside className="self-start border bg-neutral-50 p-5 sm:p-6" aria-label="Order summary">
    <h2 className="text-xl font-bold">Order summary</h2>
    <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-2"><dt>Subtotal</dt><dd>{formatCents(subtotal)}</dd></div><div className="flex justify-between gap-2"><dt>Standard shipping</dt><dd>{shipping ? formatCents(shipping) : subtotal ? "Free" : "—"}</dd></div><div className="flex justify-between gap-2 border-t pt-3 text-base font-bold"><dt>Total (USD)</dt><dd>{formatCents(subtotal + shipping)}</dd></div></dl>
    {children && <div className="mt-5">{children}</div>}
  </aside>;
}
