import { NextResponse, type NextRequest } from "next/server";
import { adminChallenge, authorizedAdmin } from "@/lib/admin-auth";

export async function middleware(request: NextRequest) {
  if (!await authorizedAdmin(request.headers.get("authorization"))) return adminChallenge();
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
