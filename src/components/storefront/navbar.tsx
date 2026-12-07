"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useCart } from "@/store/cart.store";
import { CartDrawer } from "./cart-drawer";

export function Navbar({ name }: { name: string }) {
  useEffect(() => { void useCart.persist.rehydrate(); }, []);
  return <header>
    <p className="bg-neutral-950 px-4 py-2 text-center text-xs font-medium tracking-wide text-white">Free standard shipping on orders $50+</p>
    <div className="border-b"><div className="shell flex h-16 items-center justify-between gap-2">
      <Link href="/" className="text-lg font-black tracking-tight sm:text-xl">{name.startsWith("_") ? name : <>{name}<span aria-hidden="true">_</span></>}</Link>
      <nav className="flex items-center gap-1 text-sm sm:gap-5" aria-label="Main navigation"><Link href="/#collection" className="px-2 py-2 hover:underline">Shop</Link><Link href="/order/lookup" className="px-2 py-2 hover:underline">Track order</Link><CartDrawer /></nav>
    </div></div>
  </header>;
}
