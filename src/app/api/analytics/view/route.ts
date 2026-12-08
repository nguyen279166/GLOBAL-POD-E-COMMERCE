import { type NextRequest } from "next/server";
import { analyticsEnabled, optOutCookie, recordTraffic, shouldIgnoreTraffic, trafficSource } from "@/lib/analytics";

export async function POST(request: NextRequest) {
  const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!analyticsEnabled()) return empty(204);
  // A browser on another origin should not be able to inflate our view counters.
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if (site ? site !== "same-origin" : !origin || origin !== request.nextUrl.origin) return empty(403);
  if (shouldIgnoreTraffic(request, request.cookies.get(optOutCookie)?.value === "1")) return empty(204);
  const params = request.nextUrl.searchParams;
  const tag = params.get("source");
  const referrer = params.get("referrer");
  await recordTraffic("PAGE_VIEW", trafficSource(tag && tag.length <= 16 ? tag : null, referrer && referrer.length <= 255 ? referrer : null, origin ?? request.nextUrl.origin));
  return empty(204);
}
