import { z } from "zod";
import { adminChallenge, authorizedAdmin } from "@/lib/admin-auth";
import { env } from "@/lib/env";
import { errorJson, requestJson } from "@/lib/http";
import { submitOrderToPOD } from "@/services/pod.service";

const schema = z.object({ orderId: z.string().regex(/^[a-zA-Z0-9]{1,80}$/) });

export async function POST(request: Request) {
  if (!await authorizedAdmin(request.headers.get("authorization"))) return adminChallenge();
  if (request.headers.get("origin") !== new URL(env().NEXT_PUBLIC_APP_URL).origin) return errorJson("Origin not allowed.", 403);
  const form = request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded");
  const input = form ? schema.safeParse({ orderId: (await request.formData()).get("orderId") }) : await requestJson(request, schema);
  if (!input?.success) return errorJson("Invalid order ID.", 400);
  const result = await submitOrderToPOD(input.data.orderId);
  if (form) return Response.redirect(new URL(`/admin/orders?retry=${result}`, env().NEXT_PUBLIC_APP_URL), 303);
  return Response.json({ success: result === "submitted", result }, { status: result === "submitted" ? 200 : result === "failed" ? 502 : 409 });
}
