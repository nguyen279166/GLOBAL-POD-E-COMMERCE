import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const localDb = new URL(
  process.env.TEST_DATABASE_URL ??
    "postgresql://pod:pod_local@127.0.0.1:55432/pod_store",
);
if (!["127.0.0.1", "localhost", "[::1]"].includes(localDb.hostname)) throw new Error("E2E requires a local test database.");
process.env.DATABASE_URL = localDb.href;

export const testBase = "http://127.0.0.1:3191";
const failedBase = "http://127.0.0.1:3192";
const sandboxFixtureBase = "http://127.0.0.1:3193";
const server = (url: string, fail: boolean) => ({
  command: `npm run start -- --hostname 127.0.0.1 --port ${new URL(url).port}`,
  url,
  reuseExistingServer: false,
  env: {
    DATABASE_URL: localDb.href,
    NEXT_PUBLIC_APP_URL: url,
    COMMERCE_MODE: "demo",
    PAYPAL_MODE: "sandbox",
    DEMO_POD_FAIL: String(fail),
    ADMIN_SECRET_TOKEN: "playwright-admin-password",
    ANALYTICS_ENABLED: "true",
    ANALYTICS_ETSY_LISTING_URL: "https://www.etsy.com/listing/4633629702",
  },
});

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: { ...devices["Desktop Chrome"], baseURL: testBase },
  webServer: [server(testBase, false), server(failedBase, true), {
    command: "node --require ./tests/paypal-fixture.cjs ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3193",
    url: sandboxFixtureBase, reuseExistingServer: false,
    env: {
      DATABASE_URL: localDb.href, NEXT_PUBLIC_APP_URL: sandboxFixtureBase, COMMERCE_MODE: "provider", PAYPAL_MODE: "sandbox",
      PAYPAL_SANDBOX_PRINTIFY: "false", NEXT_PUBLIC_PAYPAL_CLIENT_ID: "fixture-client", PAYPAL_CLIENT_SECRET: "fixture-secret", PAYPAL_WEBHOOK_ID: "fixture-webhook",
      PRINTIFY_API_TOKEN: "", PRINTIFY_SHOP_ID: "", PRINTIFY_WEBHOOK_SECRET: "", RESEND_API_KEY: "",
    },
  }],
});
