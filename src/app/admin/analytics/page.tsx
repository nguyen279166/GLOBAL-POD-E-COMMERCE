import Link from "next/link";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { authorizedAdmin } from "@/lib/admin-auth";
import { analyticsEnabled, etsyListingUrl, optOutCookie } from "@/lib/analytics";
import { db } from "@/lib/db";
import { formatCents, toCents } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata = { title: "Storefront analytics", robots: { index: false, follow: false } };

function utcDate(date: Date) { return date.toISOString().slice(0, 10); }

export default async function AdminAnalytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!await authorizedAdmin((await headers()).get("authorization"))) notFound();
  const { days: range } = await searchParams;
  const days = range === "30" ? 30 : 7;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const since = new Date(today);
  since.setUTCDate(today.getUTCDate() - days + 1);
  const [traffic, paid, jar] = await Promise.all([
    db().trafficDaily.groupBy({ by: ["kind", "source"], where: { day: { gte: since, lte: today } }, _sum: { count: true } }),
    db().order.aggregate({ where: { paymentStatus: "PAID", isDemo: false, livePaidAt: { gte: since } }, _count: { _all: true }, _sum: { totalUsd: true } }),
    cookies(),
  ]);
  const sources = new Map<string, { views: number; clicks: number }>();
  let views = 0;
  let clicks = 0;
  for (const row of traffic) {
    const counts = sources.get(row.source) ?? { views: 0, clicks: 0 };
    const count = row._sum.count ?? 0;
    if (row.kind === "PAGE_VIEW") { counts.views += count; views += count; }
    if (row.kind === "ETSY_CLICK") { counts.clicks += count; clicks += count; }
    sources.set(row.source, counts);
  }
  const excluded = jar.get(optOutCookie)?.value === "1";
  const cards = [["Storefront page views", views], ["Clicks to Etsy", clicks], ["Paid website orders", paid._count._all], ["Paid website order total", formatCents(paid._sum.totalUsd ? toCents(paid._sum.totalUsd) : 0)]];

  return <main className="shell py-10">
    <nav className="flex gap-4 text-sm" aria-label="Admin navigation"><Link className="underline" href="/">← Storefront</Link><Link className="underline" href="/admin/orders">Orders</Link></nav>
    <h1 className="mt-4 text-4xl font-black tracking-tight">Storefront analytics</h1>
    <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
      <span>{utcDate(since)} to {utcDate(today)} (UTC)</span>
      {[7, 30].map((option) => <Link key={option} href={`/admin/analytics?days=${option}`} aria-current={option === days ? "page" : undefined} className={option === days ? "font-semibold underline" : "underline"}>{option} days</Link>)}
    </div>
    {!analyticsEnabled() && <p className="mt-4 border p-3 text-sm">Traffic collection is off. Existing totals and confirmed live payments still appear here.</p>}
    <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value]) => <div key={label} className="border p-4"><dt className="text-sm text-neutral-700">{label}</dt><dd className="mt-2 text-3xl font-bold">{value}</dd></div>)}</dl>
    <p className="mt-3 text-sm text-neutral-700">Views count homepage and product page loads, not unique visitors. Website purchases count confirmed live PayPal payments since installation, excluding demo and sandbox. Find Etsy orders in Etsy Stats.</p>
    <h2 className="mt-8 text-xl font-bold">Traffic by source</h2>
    <table className="mt-3 w-full border text-left text-sm"><thead><tr className="border-b"><th className="p-3" scope="col">Source</th><th className="p-3" scope="col">Page views</th><th className="p-3" scope="col">Etsy clicks</th></tr></thead><tbody>
      {[...sources].sort(([a], [b]) => a.localeCompare(b)).map(([source, counts]) => <tr key={source} className="border-b"><th className="p-3 font-normal capitalize" scope="row">{source}</th><td className="p-3">{counts.views}</td><td className="p-3">{counts.clicks}</td></tr>)}
      {!sources.size && <tr><td className="p-3 text-neutral-700" colSpan={3}>No tracked traffic in this period.</td></tr>}
    </tbody></table>
    <h2 className="mt-8 text-xl font-bold">Campaign links</h2>
    {etsyListingUrl() ? <p className="mt-2 text-sm">Tracked links to the Etsy listing: <code>/go/etsy?utm_source=tiktok</code> and <code>/go/etsy?utm_source=youtube</code>.</p> : <p className="mt-2 text-sm">Set <code>ANALYTICS_ETSY_LISTING_URL</code> to enable tracked Etsy links.</p>}
    <p className="mt-2 text-sm">To send traffic to the website instead, add <code>?utm_source=tiktok</code> or <code>?utm_source=youtube</code> to the landing page URL.</p>
    <h2 className="mt-8 text-xl font-bold">Exclude your own traffic</h2>
    <p className="mt-2 text-sm text-neutral-700">Browser exclusion survives IP changes. To exclude a network on Vercel, also set <code>ANALYTICS_EXCLUDED_IPS</code>. Neither method changes earlier counts.</p>
    <form className="mt-3" method="post" action="/api/admin/analytics-exclusion"><button className="border px-3 py-2 text-sm font-semibold" type="submit">{excluded ? "Resume tracking this browser" : "Exclude this browser"}</button></form>
  </main>;
}
