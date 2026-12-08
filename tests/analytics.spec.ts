import { expect, test } from "@playwright/test";
import { testBase } from "../playwright.config";
import { shouldIgnoreTraffic } from "../src/lib/analytics";

test("tracks tagged page views and Etsy redirects, but skips excluded browsers", async ({ request, browser }) => {
  expect((await request.get("/admin/analytics")).status()).toBe(401);
  const context = await browser.newContext({ baseURL: testBase, httpCredentials: { username: "admin", password: "playwright-admin-password" } });
  try {
    const page = await context.newPage();
    const dashboard = await context.newPage();
    const sourceCounts = () => dashboard.getByRole("row", { name: /^youtube\b/i }).getByRole("cell").allTextContents();
    const readCounts = async () => {
      await dashboard.goto("/admin/analytics");
      const [views = "0", clicks = "0"] = await sourceCounts();
      return [Number(views), Number(clicks)];
    };
    const [views, clicks] = await readCounts();
    expect(await dashboard.getByText("Paid website orders", { exact: true }).count()).toBe(1);

    const posted = page.waitForResponse((response) => response.url().includes("/api/analytics/view"));
    await page.goto("/?utm_source=youtube");
    expect((await posted).status()).toBe(204);
    const redirect = await context.request.get("/go/etsy?utm_source=youtube", { maxRedirects: 0 });
    expect(redirect.status()).toBe(302);
    expect(redirect.headers().location).toBe("https://www.etsy.com/listing/4633629702");
    await expect.poll(readCounts).toEqual([views + 1, clicks + 1]);

    await dashboard.getByRole("button", { name: "Exclude this browser" }).click();
    await expect(dashboard.getByRole("button", { name: "Resume tracking this browser" })).toBeVisible();
    const postedAgain = page.waitForResponse((response) => response.url().includes("/api/analytics/view"));
    await page.reload();
    expect((await postedAgain).status()).toBe(204);
    expect((await context.request.get("/go/etsy?utm_source=youtube", { maxRedirects: 0 })).status()).toBe(302);
    expect(await readCounts()).toEqual([views + 1, clicks + 1]);
    await expect(dashboard.getByRole("button", { name: "Resume tracking this browser" })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("compares normalized IPs only against the Vercel proxy header", () => {
  const before = { vercel: process.env.VERCEL, ips: process.env.ANALYTICS_EXCLUDED_IPS };
  process.env.VERCEL = "1";
  process.env.ANALYTICS_EXCLUDED_IPS = "192.0.2.5, 2001:0db8:0:0:0:0:0:1";
  const ignored = (addressHeaders: Record<string, string>) => shouldIgnoreTraffic(new Request(testBase, { headers: { "user-agent": "Mozilla/5.0", ...addressHeaders } }), false);
  try {
    expect(ignored({ "x-vercel-forwarded-for": "::ffff:c000:205" })).toBe(true);
    expect(ignored({ "x-vercel-forwarded-for": "2001:db8::1" })).toBe(true);
    expect(ignored({ "x-forwarded-for": "192.0.2.5" })).toBe(false);
    expect(ignored({ "x-vercel-forwarded-for": "192.0.2.6" })).toBe(false);
    expect(ignored({ "sec-gpc": "1" })).toBe(true);
  } finally {
    if (before.vercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = before.vercel;
    if (before.ips === undefined) delete process.env.ANALYTICS_EXCLUDED_IPS; else process.env.ANALYTICS_EXCLUDED_IPS = before.ips;
  }
});
