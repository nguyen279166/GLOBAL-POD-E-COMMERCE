import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "_STACKWEAR — Developer tees", template: "%s | _STACKWEAR" },
  description: "Minimalist developer tees printed to order.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
