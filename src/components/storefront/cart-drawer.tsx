"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cartCount, cartSubtotal, useCart } from "@/store/cart.store";
import { formatCents } from "@/lib/pricing";
import { CartLines } from "./cart-lines";
import { ShippingProgress } from "./shipping-progress";

export function CartDrawer() {
  const { items, drawerOpen, setDrawerOpen } = useCart();
  const count = cartCount(items);
  const subtotal = cartSubtotal(items);
  return <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
    <SheetTrigger asChild><Button variant="ghost" aria-label={`Open cart, ${count} items`} className="gap-1.5"><ShoppingBag aria-hidden="true" /><span className={`inline-flex min-w-5 items-center justify-center px-1 font-mono text-xs tabular-nums transition-colors ${count > 0 ? "bg-neutral-950 text-white" : "text-neutral-600"}`}>{count}</span></Button></SheetTrigger>
    <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
      <SheetHeader className="border-b"><SheetTitle>Your cart ({count})</SheetTitle><SheetDescription>Free standard shipping on orders of $50 or more.</SheetDescription></SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4"><ShippingProgress subtotal={subtotal} />{count ? <div className="mt-3" onClick={(event) => { if ((event.target as Element).closest("a")) setDrawerOpen(false); }}><CartLines /></div> : <p className="py-8 text-sm text-neutral-600">Your cart is empty.</p>}</div>
      <div className="grid gap-3 border-t p-5"><p className="flex justify-between font-semibold"><span>Subtotal</span><span>{formatCents(subtotal)}</span></p>
        <Button asChild onClick={() => setDrawerOpen(false)}><Link href={count ? "/checkout" : "/#collection"}>{count ? "Checkout" : "Browse tees"}</Link></Button>
        {count > 0 && <Button asChild variant="outline" onClick={() => setDrawerOpen(false)}><Link href="/cart">View full cart</Link></Button>}
      </div>
    </SheetContent>
  </Sheet>;
}
