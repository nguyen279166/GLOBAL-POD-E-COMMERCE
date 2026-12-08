import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { countries } from "@/lib/checkout";
import { storeConfig } from "@/lib/env";

const types = { shipping: "Shipping Policy", refund: "Refund & Return Policy", privacy: "Privacy Policy", terms: "Terms of Service" } as const;

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  if (!Object.hasOwn(types, type)) return { title: "Policy not found" };
  const title = types[type as keyof typeof types];
  return {
    title,
    description: `${title} for orders placed on ${storeConfig().domain}.`,
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!Object.hasOwn(types, type)) notFound();
  const source = await readFile(join(process.cwd(), "POLICY_TEMPLATES.md"), "utf8");
  const { name, domain, supportEmail } = storeConfig();
  const content = source.split(/^## \d+\. /m).find((section) => section.split(/\r?\n/, 1)[0].endsWith(`(\`/policies/${type}\`)`));
  if (!content) notFound();
  const body = content.slice(content.indexOf("\n") + 1).trim().replaceAll("support@yourdomain.com", () => supportEmail).replaceAll("STORE_NAME", () => name).replaceAll("STORE_DOMAIN", () => domain).replaceAll("SUPPORT_EMAIL", () => supportEmail);
  return <article className="shell max-w-3xl py-12 sm:py-16"><p className="eyebrow text-neutral-600">{name} / {domain}</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{types[type as keyof typeof types]}</h1><div className="policy-copy mt-7"><p className="mb-4">This policy applies to {domain}. For Etsy orders, see the policies on Etsy.</p>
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
