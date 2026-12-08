"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function TrafficTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    // Do not track checkout, order lookup, cart, policies, or admin pages.
    if (pathname !== "/" && !/^\/products\/[^/]+$/.test(pathname)) return;
    const incoming = new URLSearchParams(window.location.search).get("utm_source")?.toLowerCase();
    const tag = incoming && /^(tiktok|youtube|reddit|instagram|pinterest|facebook|x)$/.test(incoming) ? incoming : "";
    let referrerOrigin = "";
    try { referrerOrigin = new URL(document.referrer).origin; } catch { /* Direct visit. */ }
    const query = new URLSearchParams({ source: tag, referrer: referrerOrigin });
    void fetch(`/api/analytics/view?${query}`, { method: "POST", keepalive: true, cache: "no-store" }).catch(() => {});
  }, [pathname]);

  return null;
}
