import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { authorizedAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { env, shouldSubmitToPrintify } from "@/lib/env";
import { formatCents, toCents } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order administration", robots: { index: false, follow: false } };
const notices = { submitted: "POD submission succeeded.", failed: "POD submission failed. See the latest error below.", "not-claimed": "Order is not eligible or another retry is running." } as const;
const pageSize = 30;

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ retry?: string; page?: string }> }) {
  if (!await authorizedAdmin((await headers()).get("authorization"))) notFound();
  const { retry, page } = await searchParams;
  const position = typeof page === "string" && /^\d{1,5}$/.test(page) ? Math.max(1, Number(page)) : 1;
  const [orders, count] = await Promise.all([db().order.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (position - 1) * pageSize, take: pageSize, include: { items: true } }), db().order.count()]);
  const podEnabled = env().COMMERCE_MODE === "demo" || shouldSubmitToPrintify();
  return <main className="shell py-10"><Link className="text-sm underline" href="/">← Storefront</Link><Link className="ml-4 text-sm underline" href="/admin/analytics">Analytics</Link><h1 className="mt-4 text-4xl font-black tracking-tight">Orders</h1><p className="mt-2 text-sm text-neutral-700">{count} orders · Estimated margin = total less product base cost, before shipping and payment fees.</p>
    {retry && Object.hasOwn(notices, retry) && <p role="status" className="mt-4 border p-3">{notices[retry as keyof typeof notices]}</p>}
    <div className="mt-6 border"><Table><TableHeader><TableRow>{["Order", "Customer", "Payment", "Fulfillment", "Total", "Est. margin", "POD error / retry"].map((heading) => <TableHead key={heading}>{heading}</TableHead>)}</TableRow></TableHeader><TableBody>
      {orders.map((order) => {
        const total = toCents(order.totalUsd);
        const margin = total - order.items.reduce((sum, item) => sum + item.quantity * toCents(item.baseCostUsd), 0);
        const retryable = podEnabled && order.paymentStatus === "PAID" && !order.podOrderId && ["UNFULFILLED", "FAILED_SUBMISSION"].includes(order.fulfillmentStatus);
        return <TableRow key={order.id}><TableCell><Link className="font-mono text-xs underline" href={`/order/${order.orderNumber}`}>{order.orderNumber}</Link><p className="text-xs text-neutral-600">{order.createdAt.toISOString().slice(0, 10)} UTC {order.isDemo && "· Demo"}</p></TableCell>
          <TableCell>{order.customerName}<p className="text-xs text-neutral-600">{order.customerEmail}</p></TableCell><TableCell><Badge variant="outline">{order.paymentStatus}</Badge></TableCell><TableCell><Badge variant="outline">{order.fulfillmentStatus === "SUBMITTED" ? (order.isDemo ? "Demo fulfillment submitted" : "Sent to Printify") : order.fulfillmentStatus}</Badge></TableCell>
          <TableCell>{formatCents(total)}</TableCell><TableCell>{order.paymentStatus === "PAID" ? formatCents(margin) : "—"}</TableCell>
          <TableCell className="min-w-52 whitespace-normal"><p className="max-w-64 break-words text-xs text-neutral-700">{order.podErrorMessage ?? "—"}</p>{retryable && <form action="/api/admin/retry-pod" method="post" className="mt-2"><input type="hidden" name="orderId" value={order.id} /><Button type="submit" size="sm" variant="outline">Retry POD Submission</Button></form>}</TableCell></TableRow>;
      })}
      {!orders.length && <TableRow><TableCell colSpan={7} className="py-8 text-center text-neutral-700">No orders on this page.</TableCell></TableRow>}
    </TableBody></Table></div>
    <nav className="mt-5 flex gap-4 text-sm" aria-label="Order pages">{position > 1 && <Link className="underline" href={`/admin/orders?page=${position - 1}`}>Previous</Link>}<span>Page {position}</span>{position * pageSize < count && <Link className="underline" href={`/admin/orders?page=${position + 1}`}>Next</Link>}</nav>
  </main>;
}
