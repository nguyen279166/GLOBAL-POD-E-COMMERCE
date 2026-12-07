import { CheckoutClient } from "@/components/checkout/checkout-client";
import { env } from "@/lib/env";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  const config = env();
  return <CheckoutClient isDemo={config.COMMERCE_MODE === "demo"} clientId={config.NEXT_PUBLIC_PAYPAL_CLIENT_ID} />;
}
