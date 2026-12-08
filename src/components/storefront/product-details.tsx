import type { ReactNode } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return <details className="group border-b border-neutral-200">
    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
      {label}
      <Plus aria-hidden="true" className="size-4 shrink-0 text-neutral-500 transition-transform duration-200 group-open:rotate-45" />
    </summary>
    <div className="max-w-prose pb-4 text-sm leading-relaxed text-neutral-700">{children}</div>
  </details>;
}

function DetailList({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1.5 pl-4">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

export function ProductDetails({ details, care, description }: { details?: string[]; care?: string[]; description: string }) {
  return <section aria-label="Product information" className="mt-8 border-t border-neutral-200">
    {(details?.length || description.trim()) ? <Disclosure label="Details & Fit">
      {details?.length ? <DetailList items={details} /> : <p className="whitespace-pre-line">{description}</p>}
    </Disclosure> : null}
    {care?.length ? <Disclosure label="Care"><DetailList items={care} /></Disclosure> : null}
    <Disclosure label="Shipping & Returns">
      <p>Each item is printed to order. Check our policies for delivery estimates and how to report an issue with your order.</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/policies/shipping" className="underline underline-offset-4">Shipping policy</Link>
        <Link href="/policies/refund" className="underline underline-offset-4">Refund & return policy</Link>
      </div>
    </Disclosure>
  </section>;
}
