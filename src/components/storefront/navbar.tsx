"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useCart } from "@/store/cart.store";
import { CartDrawer } from "./cart-drawer";

export function Navbar({ name }: { name: string }) {
  useEffect(() => { void useCart.persist.rehydrate(); }, []);
  return <header className="sticky top-0 z-40">
    <p className="flex items-center justify-center gap-2 bg-neutral-950 px-4 py-2 text-center font-mono text-[11px] font-medium tracking-[0.12em] text-neutral-100 uppercase">
      <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-lime-300 motion-safe:animate-pulse" />
      <span>Free standard shipping on orders $50+ · Ships to 31 countries</span>
    </p>
    <div className="border-b border-neutral-200/80 bg-white/85 backdrop-blur-md"><div className="shell flex h-16 items-center justify-between gap-2">
      <Link href="/" className="text-lg font-black tracking-tight sm:text-xl">{name.startsWith("_") ? <><span className="animate-caret inline-block">_</span>{name.slice(1)}</> : <>{name}<span aria-hidden="true" className="animate-caret inline-block">_</span></>}</Link>
      <nav className="flex items-center gap-1 text-sm font-medium sm:gap-5" aria-label="Main navigation">
        <Link href="/#collection" className="px-2 py-2 text-neutral-700 transition-colors hover:text-neutral-950 hover:underline underline-offset-4">Shop</Link>
        <Link href="/order/lookup" className="px-2 py-2 text-neutral-700 transition-colors hover:text-neutral-950 hover:underline underline-offset-4">Track order</Link>
        <CartDrawer />
      </nav>
    </div></div>
  </header>;
}
