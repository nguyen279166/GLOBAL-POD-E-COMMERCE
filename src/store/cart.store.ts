"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { FREE_SHIPPING_CENTS, MAX_CART_LINES, MAX_QUANTITY } from "@/lib/pricing";

export type CartItem = { variantId: string; slug: string; title: string; image: string; size: string; color: string; priceCents: number; quantity: number };
type Cart = {
  items: CartItem[]; drawerOpen: boolean;
  addItem: (item: CartItem) => void; updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void; clear: () => void; setDrawerOpen: (open: boolean) => void;
  updatePrices: (prices: { variantId: string; priceCents: number }[]) => void;
};

export const cartSubtotal = (items: CartItem[]) => items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
export const cartCount = (items: CartItem[]) => items.reduce((sum, item) => sum + item.quantity, 0);
export const freeShipping = (subtotal: number) => ({ remaining: Math.max(0, FREE_SHIPPING_CENTS - subtotal), percent: Math.min(100, subtotal / FREE_SHIPPING_CENTS * 100) });
const clamp = (quantity: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity) || 1));

export const useCart = create<Cart>()(persist((set) => ({
  items: [], drawerOpen: false,
  addItem: (item) => set(({ items }) => {
    const matching = items.find((line) => line.variantId === item.variantId);
    return { drawerOpen: true, items: matching
      ? items.map((line) => line.variantId === item.variantId ? { ...item, quantity: clamp(line.quantity + item.quantity) } : line)
      : items.length < MAX_CART_LINES ? [...items, { ...item, quantity: clamp(item.quantity) }] : items };
  }),
  updateQuantity: (id, quantity) => set(({ items }) => ({ items: items.map((item) => item.variantId === id ? { ...item, quantity: clamp(quantity) } : item) })),
  removeItem: (id) => set(({ items }) => ({ items: items.filter((item) => item.variantId !== id) })),
  updatePrices: (prices) => set(({ items }) => {
    const byId = new Map(prices.map(({ variantId, priceCents }) => [variantId, priceCents]));
    return { items: items.map((item) => ({ ...item, priceCents: byId.get(item.variantId) ?? item.priceCents })) };
  }),
  clear: () => set({ items: [], drawerOpen: false }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
}), { name: "stackwear-cart-v1", partialize: ({ items }) => ({ items }), skipHydration: true }));
