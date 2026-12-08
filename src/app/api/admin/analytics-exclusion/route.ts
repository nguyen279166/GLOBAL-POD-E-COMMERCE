import { NextResponse, type NextRequest } from "next/server";
import { adminChallenge, authorizedAdmin } from "@/lib/admin-auth";
import { optOutCookie } from "@/lib/analytics";
import { env } from "@/lib/env";

export async function POST(request: NextRequest) {
  if (!await authorizedAdmin(request.headers.get("authorization"))) return adminChallenge();
  const site = new URL(env().NEXT_PUBLIC_APP_URL);
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite ? fetchSite !== "same-origin" : !origin || (origin !== site.origin && origin !== request.nextUrl.origin)) return new Response(null, { status: 403 });
  const excluded = request.cookies.get(optOutCookie)?.value === "1";
  const response = new NextResponse(null, { status: 303, headers: { Location: "/admin/analytics", "Cache-Control": "private, no-store" } });
  response.cookies.set(optOutCookie, "1", { maxAge: excluded ? 0 : 31_536_000, httpOnly: true, secure: site.protocol === "https:", sameSite: "lax", path: "/" });
  return response;
}
