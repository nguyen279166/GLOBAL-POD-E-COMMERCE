import type { Metadata } from "next";
import { countries } from "@/lib/checkout";
import { socialMetadata, storefrontName, storefrontOrigin } from "@/lib/storefront-seo";
import "./globals.css";

const title = `${storefrontName} — Minimalist Developer Tees & Hoodies`;
const summary = "Minimalist graphic tees and hoodies made for people who ship. Quiet fronts, honest backs.";
const description = `${summary} Printed to order, ships to ${Object.keys(countries).length} countries.`;

export const metadata: Metadata = {
  metadataBase: new URL(storefrontOrigin),
  title: { default: title, template: `%s | ${storefrontName}` },
  description,
  ...socialMetadata({ title, description, url: "./", twitterDescription: summary }),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
