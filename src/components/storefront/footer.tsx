import Link from "next/link";
import { storeConfig } from "@/lib/env";

export function Footer() {
  const { name, supportEmail, domain } = storeConfig();
  return <footer className="mt-auto border-t border-neutral-800 bg-neutral-950 text-white">
    <div className="shell grid gap-8 py-10 sm:grid-cols-[1fr_auto] sm:items-start">
      <div><Link href="/" className="text-xl font-black tracking-tight">{name.startsWith("_") ? <><span className="animate-caret inline-block text-lime-300">_</span>{name.slice(1)}</> : <>{name}<span className="animate-caret inline-block text-lime-300">_</span></>}</Link><p className="mt-2 text-sm text-neutral-400">Made for the people who make the internet.</p><a className="mt-4 inline-block text-sm underline underline-offset-4" href={`mailto:${supportEmail}`}>{supportEmail}</a></div>
      <nav aria-label="Store policies" className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">{Object.entries({ shipping: "Shipping", refund: "Returns", privacy: "Privacy", terms: "Terms" }).map(([type, text]) => <Link className="hover:underline" key={type} href={`/policies/${type}`}>{text}</Link>)}</nav>
    </div>
    <div className="shell border-t border-neutral-800 py-4 text-xs text-neutral-400">© {new Date().getFullYear()} {name} · {domain}</div>
  </footer>;
}
