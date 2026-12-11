import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations.map(({ id, nodes }) => ({ id, elements: nodes.map((node) => node.target) }))).toEqual([]);
}

test("mobile accessibility: home, product, size chart, checkout and policies", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await audit(page);
  await page.getByRole("link", { name: /Works on My Machine/ }).click();
  await audit(page);
  await page.getByRole("button", { name: "Size chart" }).click();
  await audit(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Size chart" })).toBeFocused();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Checkout" }).click();
  const country = page.getByLabel("Country", { exact: true });
  await expect(country).toBeVisible();
  const checkoutDestinations = await country.locator("option").allTextContents();
  expect(checkoutDestinations).toEqual(expect.arrayContaining(["United States", "Canada", "United Kingdom", "Australia", "Germany", "France"]));
  await country.selectOption("DE");
  await expect(page.getByLabel("State / province (optional)")).not.toHaveAttribute("required");
  await audit(page);
  for (const slug of ["shipping", "refund", "privacy", "terms"]) {
    await page.goto(`/policies/${slug}`);
    if (slug === "shipping") {
      await page.getByText("View the full country list").click();
      const listed = await page.getByRole("region", { name: "Checkout destinations" }).getByRole("listitem").allTextContents();
      expect(listed.sort()).toEqual(checkoutDestinations.sort());
    }
    await audit(page);
  }
});

test("checks accepted total and destination before creating a payment", async ({ request }) => {
  const db = new PrismaClient();
  try {
    const variant = await db.productVariant.findUniqueOrThrow({ where: { sku: "WORKS-ON-MY-MACHINE-BLACK-S" } });
    const customer = { name: "Launch audit", email: "launch-audit@example.com" };
    const address = { line1: "123 Market Street", city: "San Francisco", state: "CA", postalCode: "94105", countryCode: "US" };
    const items = [{ variantId: variant.id, quantity: 1 }];
    const count = () => db.order.count({ where: { customerEmail: customer.email } });
    const before = await count();
    const stale = await request.post("/api/checkout/create-order", { data: { customer, address, items, acceptedTotalCents: 2898 } });
    expect(stale.status()).toBe(409);
    expect(await stale.json()).toMatchObject({ prices: [{ variantId: variant.id, priceCents: 2499 }] });
    const unavailable = await request.post("/api/checkout/create-order", { data: { customer, address: { ...address, countryCode: "JP" }, items, acceptedTotalCents: 2998 } });
    expect(unavailable.status()).toBe(400);
    expect(await unavailable.json()).toMatchObject({ error: "We do not ship to that country yet." });
    expect(await count()).toBe(before);
    const res = await request.get("/order/lookup");
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(res.headers()["referrer-policy"]).toBe("no-referrer");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  } finally { await db.$disconnect(); }
});

test("a stale cart updates the total, preserves the address and requires reconfirmation", async ({ page }) => {
  await page.goto("/products/works-on-my-machine");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => {
    const key = "stackwear-cart-v1";
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    saved.state.items[0].priceCents = 2399;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.goto("/checkout");
  const summary = page.getByRole("complementary", { name: "Order summary" });
  const confirm = page.getByRole("button", { name: "Confirm shipping address" });
  const pay = page.getByRole("button", { name: "Place demo order (no charge)" });
  await expect(summary.getByText("$28.98", { exact: true })).toBeVisible();
  await confirm.click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Full name").fill("Launch Audit");
  await page.getByLabel("Email", { exact: true }).fill("checkout-ui@example.com");
  await page.getByLabel("Street address").fill("123 Market Street");
  await page.getByLabel("City", { exact: true }).fill("San Francisco");
  await page.getByLabel("State code").fill("CA");
  await page.getByLabel("ZIP / postal code").fill("94105");
  await confirm.click();
  await pay.click();
  await expect(page.getByRole("alert").filter({ hasText: "Prices changed" })).toBeVisible();
  await expect(summary.getByText("$29.98", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Street address")).toHaveValue("123 Market Street");
  await expect(pay).toBeHidden();
  await confirm.click();
  await pay.click();
  await expect(page).toHaveURL(/\/order\/ORD-[0-9A-F]{24}$/);
  await expect(page.getByText("Payment: paid")).toBeVisible();
});

test("product gallery arrows wrap and a color change resets the image", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products/works-on-my-machine");
  const gallery = page.getByRole("region", { name: "Product gallery" });
  const first = gallery.getByRole("button", { name: "Show product image 1", exact: true });
  const second = gallery.getByRole("button", { name: "Show product image 2", exact: true });
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await gallery.getByRole("button", { name: "Previous product image" }).click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await gallery.getByRole("button", { name: "Next product image" }).click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "White", exact: true }).click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
});

test("SEO metadata, robots, sitemap, and custom 404", async ({ page, request }) => {
  const origin = "https://www.stackwearstudio.com";
  const defaultCover = `${origin}/brand/og-cover.png`;
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Disallow: /admin");
  expect(robotsText).toContain(`Sitemap: ${origin}/sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapXml = await sitemap.text();
  expect(sitemapXml).toContain(`${origin}/products/works-on-my-machine`);
  expect(sitemapXml).toContain(`${origin}/policies/shipping`);

  await page.goto("/");
  await expect(page).toHaveTitle("_STACKWEAR — Minimalist Developer Tees & Hoodies");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", origin);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", defaultCover);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  const cover = await request.get("/brand/og-cover.png");
  expect(cover.ok()).toBe(true);
  expect(cover.headers()["content-type"]).toContain("image/png");

  const policyDescriptions = new Set<string>();
  for (const [slug, title, summary] of [
    ["shipping", "Shipping Policy", "$4.99 standard shipping"],
    ["refund", "Refund & Return Policy", "30-day quality guarantee"],
    ["privacy", "Privacy Policy", "storefront analytics"],
    ["terms", "Terms of Service", "USD pricing"],
  ]) {
    const path = `/policies/${slug}`;
    await page.goto(path);
    await expect(page).toHaveTitle(`${title} | _STACKWEAR`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", defaultCover);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${origin}${path}`);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description).toContain(summary);
    policyDescriptions.add(description!);
  }
  expect(policyDescriptions.size).toBe(4);

  const productPath = "/products/works-on-my-machine";
  await page.goto(`${productPath}?utm_source=tiktok`);
  await expect(page).toHaveTitle(/Works on My Machine.*_STACKWEAR/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${productPath}`);
  const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
  expect(ogTitle).toContain("Works on My Machine");
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd!)).toMatchObject({
    "@type": "Product",
    name: "Works on My Machine",
    image: expect.arrayContaining([`${origin}/products/works-on-my-machine-black.svg`]),
    offers: { "@type": "Offer", url: `${origin}${productPath}`, priceCurrency: "USD", price: "24.99", availability: "https://schema.org/InStock" },
  });
  await expect(page.getByText("$24.99", { exact: true }).first()).toBeVisible();
  const crawler = await request.get(productPath, { headers: { "User-Agent": "Twitterbot/1.0" } });
  expect((await crawler.text()).split("</head>")[0]).toContain('name="twitter:card" content="summary_large_image"');

  const missing = await page.goto("/does-not-exist-at-all");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await audit(page);
});

test("Drop 001 products serve unique social cards and show the current offer in HTML", async ({ request }) => {
  const db = new PrismaClient();
  const products = [
    { slug: "no-deploys-on-fridays-hoodie", title: "No Deploys on Fridays", image: "no-deploys/4.webp", card: "no-deploys", price: "48.99" },
    { slug: "i-test-in-production-funny-programmer-t-shirt", title: "I Test in Production", image: "todo/7.webp", card: "i-test-in-production", price: "29.99" },
    { slug: "vibe-coded-in-production-t-shirt-software-developer-typography", title: "Vibe Coded in Production", image: "vibecode/1.webp", card: "vibe-coded", price: "24.99" },
  ];
  const created: string[] = [];
  const origin = "https://www.stackwearstudio.com";
  const headers = { "User-Agent": "Twitterbot/1.0" };
  const productSchema = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)![1]);
  try {
    for (const { slug, title, image, card, price } of products) {
      const mockup = `/products/printify/${image}`;
      const product = await db.product.create({
        data: {
          slug, title, description: title, images: [mockup], sizeChartJson: [],
          variants: { create: { sku: `SEO-TEST-${card}`, color: "Black", colorHex: "#171717", size: "S", priceUsd: price, baseCostUsd: "10.00", providerProductId: `seo-test-${card}`, providerVariantId: 1 } },
        },
      });
      created.push(product.id);
      const path = `/products/${slug}`;
      const cover = `/brand/og-${card}.jpg`;
      const response = await request.get(`${path}?utm_source=tiktok`, { headers });
      expect(response.ok()).toBe(true);
      const html = await response.text();
      const head = html.split("</head>")[0];
      expect(head).toContain(`rel="canonical" href="${origin}${path}"`);
      expect(head).toContain(`property="og:image" content="${origin}${cover}"`);
      expect(head).toContain(`name="twitter:image" content="${origin}${cover}"`);
      expect(head).toContain(`name="twitter:title" content="${title} — $${price}"`);
      expect(productSchema(html)).toMatchObject({ name: title, image: [`${origin}${mockup}`], offers: { price, availability: "https://schema.org/InStock" } });
      const asset = await request.get(cover);
      expect(asset.ok()).toBe(true);
      expect(asset.headers()["content-type"]).toContain("image/jpeg");
    }
    const lastId = created.at(-1)!;
    await db.productVariant.updateMany({ where: { productId: lastId }, data: { inStock: false } });
    const soldOut = await request.get(`/products/${products.at(-1)!.slug}`, { headers });
    expect(productSchema(await soldOut.text()).offers.availability).toBe("https://schema.org/OutOfStock");
  } finally {
    try {
      await db.productVariant.deleteMany({ where: { productId: { in: created } } });
      await db.product.deleteMany({ where: { id: { in: created } } });
    } finally { await db.$disconnect(); }
  }
});
