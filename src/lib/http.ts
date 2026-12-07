import { z } from "zod";
import { env, isLoopback } from "@/lib/env";

export const errorJson = (error: string, status: number) => Response.json({ error }, { status });

export async function requestJson<T>(request: Request, schema: z.ZodType<T>) {
  try { return schema.safeParse(await request.json()); } catch { return null; }
}

function isLoopbackRequest(request: Request) {
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const forwarded = request.headers.get("x-forwarded-for");
    return isLoopback(new URL(`http://${host}`)) && (!forwarded || ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(forwarded.trim()));
  }
  catch { return false; }
}

export function allowCheckout(request: Request) {
  return env().COMMERCE_MODE !== "demo" || isLoopbackRequest(request);
}

export function isLocalPayPalSandbox(request: Request) {
  const config = env();
  return process.env.NODE_ENV === "development" && config.PAYPAL_MODE === "sandbox" && !config.PAYPAL_SANDBOX_PRINTIFY
    && isLoopback(new URL(config.NEXT_PUBLIC_APP_URL)) && isLoopbackRequest(request);
}

export const eventEnvelope = z.object({ id: z.string().min(1).max(100) });
