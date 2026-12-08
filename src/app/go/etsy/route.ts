import { after, type NextRequest } from "next/server";
import { analyticsEnabled, etsyListingUrl, optOutCookie, recordTraffic, shouldIgnoreTraffic, trafficSource } from "@/lib/analytics";

export function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  const destination = etsyListingUrl();
  if (!destination) return new Response("Etsy link is not configured.", { status: 404, headers });
  if (analyticsEnabled() && !shouldIgnoreTraffic(request, request.cookies.get(optOutCookie)?.value === "1")) {
    const source = trafficSource(request.nextUrl.searchParams.get("utm_source"), request.headers.get("referer"), request.nextUrl.origin);
    after(() => recordTraffic("ETSY_CLICK", source));
  }
  return new Response(null, { status: 302, headers: { ...headers, Location: destination.href } });
}

export function HEAD() {
  const destination = etsyListingUrl();
  return new Response(null, { status: destination ? 302 : 404, headers: { "Cache-Control": "no-store", ...(destination && { Location: destination.href }) } });
}
