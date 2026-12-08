import { isIP } from "node:net";
import { db } from "@/lib/db";

export const optOutCookie = "stackwear_analytics_exclude";
export type TrafficEvent = "PAGE_VIEW" | "ETSY_CLICK";
const channels = ["tiktok", "youtube", "reddit", "instagram", "pinterest", "facebook", "x"] as const;
const channelSet = new Set<string>(channels);
const hosts: Record<string, string> = {
  "tiktok.com": "tiktok", "youtube.com": "youtube", "youtu.be": "youtube", "reddit.com": "reddit",
  "instagram.com": "instagram", "pinterest.com": "pinterest", "facebook.com": "facebook", "x.com": "x", "twitter.com": "x",
};

export function analyticsEnabled() {
  return process.env.ANALYTICS_ENABLED === "true";
}

export function etsyListingUrl() {
  try {
    const url = new URL(process.env.ANALYTICS_ETSY_LISTING_URL ?? "");
    if (url.protocol === "https:" && url.hostname === "www.etsy.com" && !url.port && !url.username && !url.password && /^\/listing\/\d+(?:\/[^/]+)?\/?$/.test(url.pathname)) return url;
  } catch { /* No outbound destination configured. */ }
  return null;
}

function normalizeIp(raw: string | null | undefined): string | null {
  const ip = raw?.trim();
  if (!ip) return null;
  const family = isIP(ip);
  if (family === 4) return ip;
  if (family !== 6 || ip.includes("%")) return null;
  const ipv6 = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(ipv6);
  if (!mapped) return ipv6;
  const high = Number.parseInt(mapped[1], 16);
  const low = Number.parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

export function shouldIgnoreTraffic(request: Request, excludedBrowser: boolean) {
  if (excludedBrowser || request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return true;
  const agent = request.headers.get("user-agent");
  if (!agent || /bot\b|crawl|spider|preview|headless|facebookexternalhit|slackbot/i.test(agent)) return true;
  if (/prefetch|prerender/i.test(["purpose", "sec-purpose", "x-moz"].map((key) => request.headers.get(key)).join(" "))) return true;
  // On Vercel only trust its own proxy-provided header, not a client-supplied forwarding chain.
  const ip = process.env.VERCEL === "1" ? normalizeIp(request.headers.get("x-vercel-forwarded-for")) : null;
  return ip !== null && (process.env.ANALYTICS_EXCLUDED_IPS ?? "").split(",").some((value) => normalizeIp(value) === ip);
}

export function trafficSource(tag: string | null, referrer: string | null, sameOrigin?: string) {
  const source = tag?.toLowerCase();
  if (source && channelSet.has(source)) return source;
  if (referrer) {
    try {
      const url = new URL(referrer);
      if (sameOrigin && url.origin === sameOrigin) return "direct";
      const labels = url.hostname.toLowerCase().split(".");
      const domain = labels.slice(-2).join(".");
      if (Object.hasOwn(hosts, domain)) return hosts[domain];
      return "other";
    } catch { /* Invalid referrer. */ }
  }
  return "direct";
}

export async function recordTraffic(kind: TrafficEvent, source: string) {
  const day = new Date().toISOString().slice(0, 10);
  try {
    await db().$executeRaw`
      INSERT INTO "TrafficDaily" ("day", "kind", "source", "count") VALUES (${day}::date, ${kind}, ${source}, 1)
      ON CONFLICT ("day", "kind", "source") DO UPDATE SET "count" = "TrafficDaily"."count" + 1
    `;
  } catch (error) {
    console.error("Storefront analytics write failed", error instanceof Error ? error.name : "Unknown error");
  }
}
