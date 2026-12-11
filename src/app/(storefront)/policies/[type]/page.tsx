import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { countries } from "@/lib/checkout";
import { storeConfig } from "@/lib/env";
import { formatCents, FREE_SHIPPING_CENTS, STANDARD_SHIPPING_CENTS } from "@/lib/pricing";
import { socialMetadata, storefrontName } from "@/lib/storefront-seo";

const policies = {
  shipping: {
    title: "Shipping Policy",
    description: `Printed to order. ${formatCents(STANDARD_SHIPPING_CENTS)} standard shipping, free on ${formatCents(FREE_SHIPPING_CENTS)}+ in merchandise (USD). Ships to ${Object.keys(countries).length} countries.`,
  },
  refund: {
    title: "Refund & Return Policy",
    description: "Learn how to request a replacement or refund for damaged, defective, misprinted or incorrect items under our 30-day quality guarantee.",
  },
  privacy: {
    title: "Privacy Policy",
    description: "Learn how we use information for checkout, fulfillment and support, how storefront analytics work, and how to make a privacy request.",
  },
  terms: {
    title: "Terms of Service",
    description: "Read the terms for orders placed on the _STACKWEAR website, including USD pricing, shipping addresses, and use of store artwork.",
  },
} as const;

function isPolicy(type: string): type is keyof typeof policies {
  return Object.hasOwn(policies, type);
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  if (!isPolicy(type)) return { title: "Policy not found" };
  const { title, description } = policies[type];
  const path = `/policies/${type}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...socialMetadata({ title: `${title} | ${storefrontName}`, description, url: path }),
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!isPolicy(type)) notFound();
  const source = await readFile(join(process.cwd(), "POLICY_TEMPLATES.md"), "utf8");
  const { name, domain, supportEmail } = storeConfig();
  const content = source.split(/^## \d+\. /m).find((section) => section.split(/\r?\n/, 1)[0].endsWith(`(\`/policies/${type}\`)`));
  if (!content) notFound();
  const body = content.slice(content.indexOf("\n") + 1).trim().replaceAll("support@yourdomain.com", () => supportEmail).replaceAll("STORE_NAME", () => name).replaceAll("STORE_DOMAIN", () => domain).replaceAll("SUPPORT_EMAIL", () => supportEmail);
  return <article className="shell max-w-3xl py-12 sm:py-16"><p className="eyebrow text-neutral-600">{name} / {domain}</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{policies[type].title}</h1><div className="policy-copy mt-7"><p className="mb-4">This policy applies to {domain}. For Etsy orders, see the policies on Etsy.</p>
    {type === "shipping" && <section aria-labelledby="shipping-destinations" className="mb-5">
      <h2 id="shipping-destinations" className="mb-2 text-lg font-bold">Checkout destinations</h2>
      <p>Website checkout accepts addresses in the following countries. Etsy destinations may differ.</p>
      <details className="mt-2 border border-neutral-200 p-3">
        <summary className="cursor-pointer font-medium">View the full country list</summary>
        <ul className="mt-2 sm:columns-2">{Object.values(countries).sort().map((country) => <li key={country}>{country}</li>)}</ul>
      </details>
    </section>}
    <ReactMarkdown>{body}</ReactMarkdown></div></article>;
}
