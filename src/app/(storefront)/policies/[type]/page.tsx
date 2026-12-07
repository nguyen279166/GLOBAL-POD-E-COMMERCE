import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { storeConfig } from "@/lib/env";

const types = { shipping: "Shipping Policy", refund: "Refund & Return Policy", privacy: "Privacy Policy", terms: "Terms of Service" } as const;

export default async function PolicyPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!Object.hasOwn(types, type)) notFound();
  const source = await readFile(join(process.cwd(), "POLICY_TEMPLATES.md"), "utf8");
  const { name, domain, supportEmail } = storeConfig();
  const content = source.split(/^## \d+\. /m).find((section) => section.split(/\r?\n/, 1)[0].endsWith(`(\`/policies/${type}\`)`));
  if (!content) notFound();
  const body = content.slice(content.indexOf("\n") + 1).trim().replaceAll("support@yourdomain.com", () => supportEmail).replaceAll("STORE_NAME", () => name).replaceAll("STORE_DOMAIN", () => domain).replaceAll("SUPPORT_EMAIL", () => supportEmail);
  return <article className="shell max-w-3xl py-12 sm:py-16"><p className="eyebrow text-neutral-600">{name} / {domain}</p><h1 className="mt-3 text-4xl font-black tracking-tight">{types[type as keyof typeof types]}</h1><div className="policy-copy mt-7"><ReactMarkdown>{body}</ReactMarkdown></div></article>;
}
