import type { Metadata } from "next";
import "./globals.css";

function siteOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.stackwearstudio.com");
  } catch {
    return new URL("https://www.stackwearstudio.com");
  }
}

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  title: { default: "_STACKWEAR — Developer tees", template: "%s | _STACKWEAR" },
  description: "Minimalist developer tees and hoodies printed to order. Quiet front, loud back.",
  openGraph: {
    type: "website",
    siteName: "_STACKWEAR",
    title: "_STACKWEAR — Drop 001 Developer Apparel",
    description: "Minimalist developer tees and hoodies printed to order. Quiet front, loud back.",
    images: [{ url: "/products/printify/vibecode/1.webp", width: 1200, height: 1200, alt: "STACKWEAR Vibe Coded in Production black tee" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "_STACKWEAR — Drop 001 Developer Apparel",
    description: "Minimalist developer tees and hoodies printed to order. Quiet front, loud back.",
    images: ["/products/printify/vibecode/1.webp"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
