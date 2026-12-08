import { z } from "zod";
import { env, isLoopback } from "@/lib/env";

export const errorJson = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function boundedText(request: Request, maxBytes: number) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
  } catch { return null; } finally { reader.releaseLock(); }
}

export async function requestJson<T>(request: Request, schema: z.ZodType<T>) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) return null;
  try { return schema.safeParse(JSON.parse(await boundedText(request, 16_384) ?? "")); } catch { return null; }
}

export function isStorefrontRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const app = new URL(env().NEXT_PUBLIC_APP_URL);
  if (origin === app.origin || origin === new URL(request.url).origin) return true;
  // The production storefront has both canonical and apex aliases.
  if (app.protocol !== "https:" || app.port) return false;
  const host = app.hostname.startsWith("www.") ? app.hostname.slice(4) : `www.${app.hostname}`;
  return origin === `https://${host}`;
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
