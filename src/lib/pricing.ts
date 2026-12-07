export const FREE_SHIPPING_CENTS = 5000;
export const STANDARD_SHIPPING_CENTS = 499;
export const MAX_QUANTITY = 20;
export const MAX_CART_LINES = 25;

export function shippingCents(subtotal: number) {
  return subtotal > 0 && subtotal < FREE_SHIPPING_CENTS ? STANDARD_SHIPPING_CENTS : 0;
}

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export function formatCents(cents: number) { return currency.format(cents / 100); }
export function toCents(value: { toString(): string }) { return Math.round(Number(value.toString()) * 100); }
export function usd(cents: number) { return (cents / 100).toFixed(2); }
