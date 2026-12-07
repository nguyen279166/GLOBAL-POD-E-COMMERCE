import { z } from "zod";

const optionalValue = z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional());
const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  NEXT_PUBLIC_APP_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
  ADMIN_SECRET_TOKEN: optionalValue,
  STORE_NAME: z.string().trim().min(1).default("_STACKWEAR"),
  SUPPORT_EMAIL: z.email().default("support@example.com"),
  STORE_DOMAIN: z.string().trim().min(1).default("localhost:3000"),
  COMMERCE_MODE: z.enum(["demo", "provider"]).default("provider"),
  DEMO_POD_FAIL: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  PAYPAL_MODE: z.enum(["sandbox", "live"]).default("sandbox"),
  NEXT_PUBLIC_PAYPAL_CLIENT_ID: optionalValue,
  PAYPAL_CLIENT_SECRET: optionalValue,
  PAYPAL_WEBHOOK_ID: optionalValue,
  PAYPAL_SANDBOX_PRINTIFY: z.enum(["false", "true"]).default("false").transform((value) => value === "true"),
  POD_PROVIDER: z.literal("printify").default("printify"),
  PRINTIFY_API_TOKEN: optionalValue,
  PRINTIFY_SHOP_ID: z.preprocess((value) => value === "" ? undefined : value, z.string().regex(/^\d+$/).optional()),
  PRINTIFY_WEBHOOK_SECRET: optionalValue,
  RESEND_API_KEY: optionalValue,
  EMAIL_FROM: z.email().default("orders@example.com"),
}).superRefine((env, ctx) => {
  const url = new URL(env.NEXT_PUBLIC_APP_URL);
  if (env.COMMERCE_MODE === "demo" && (!isLoopback(url) || env.PAYPAL_MODE === "live")) {
    ctx.addIssue({ code: "custom", path: ["COMMERCE_MODE"], message: "Demo requires a loopback APP URL and sandbox mode." });
  }
});

export function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

let cached: z.output<typeof schema> | undefined;
export function env() {
  return cached ??= schema.parse(process.env);
}

export function storeConfig() {
  return { name: env().STORE_NAME, supportEmail: env().SUPPORT_EMAIL, domain: env().STORE_DOMAIN };
}

export function shouldSubmitToPrintify() {
  return env().PAYPAL_MODE === "live" || env().PAYPAL_SANDBOX_PRINTIFY;
}
