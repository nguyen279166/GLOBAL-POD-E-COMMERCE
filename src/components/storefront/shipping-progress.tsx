import { freeShipping } from "@/store/cart.store";
import { formatCents } from "@/lib/pricing";

export function ShippingProgress({ subtotal }: { subtotal: number }) {
  const { remaining, percent } = freeShipping(subtotal);
  return <div className="space-y-2">
    <p aria-live="polite" className="text-sm font-medium">{remaining ? `You're ${formatCents(remaining)} away from free shipping.` : "You've unlocked free shipping."}</p>
    <progress aria-label="Progress toward free shipping" value={percent} max={100} className="shipping-progress block h-2 w-full" />
  </div>;
}
