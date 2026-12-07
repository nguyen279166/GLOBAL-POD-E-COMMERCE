import { existsSync } from "node:fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { convert } from "html-to-text";
import { z } from "zod";

const sizes = ["S", "M", "L", "XL", "2XL"];
const money = z.number().int().min(0).max(9_999_999_999);
const productSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  title: z.string().trim().min(1), description: z.string(), blueprint_id: z.number().int().positive(),
  is_deleted: z.boolean().optional(),
  options: z.array(z.object({ type: z.string(), values: z.array(z.object({ id: z.number().int(), title: z.string(), colors: z.array(z.string()).optional() })) })),
  variants: z.array(z.object({
    id: z.number().int().positive().max(2_147_483_647), options: z.array(z.number().int()),
    price: money, cost: money, is_enabled: z.boolean(), is_available: z.boolean(),
  })),
  images: z.array(z.object({ src: z.string(), position: z.string().nullish(), is_default: z.boolean().optional(), is_selected_for_publishing: z.boolean().optional(), order: z.number().nullable().optional() })),
});
const pageSchema = z.object({ current_page: z.number().int().positive(), last_page: z.number().int().nonnegative(), data: z.array(productSchema) });
const range = z.object({ from: z.string().nullable().optional(), to: z.string().nullable().optional() });
const guideSchema = z.object({ sizes: z.array(z.string()), types: z.array(z.object({ name: z.string(), units: z.string(), ranges: z.array(range) })) });

type Product = z.infer<typeof productSchema>;
type SizeGuide = z.infer<typeof guideSchema>;
const printifyImagePaths: Record<string, string> = {
  "images-api.printify.com": "/mockup/",
  "images.printify.com": "/",
  "d123s6f1z9g2wk.cloudfront.net": "/files/",
};
const normalizeSize = (value: string) => value.trim().toUpperCase().replace(/^XXL$/, "2XL");
const usd = (cents: number) => new Prisma.Decimal(cents).div(100);

function chartFromGuide(guide: SizeGuide | null) {
  if (!guide) return [];
  const width = guide.types.find(({ name }) => name.toLowerCase() === "width");
  const length = guide.types.find(({ name }) => name.toLowerCase() === "length");
  const measurement = (type: typeof width, index: number) => {
    if (!type) return null;
    const raw = type.ranges[index];
    const value = Number(raw?.from);
    if (!raw?.from || raw.to || !Number.isFinite(value) || value <= 0) return null;
    // Printify's `length` unit denotes millimeters; the storefront chart uses inches.
    const unit = type.units.toLowerCase();
    const divisor = unit === "in" ? 1 : unit === "cm" ? 2.54 : unit === "mm" || unit === "length" ? 25.4 : 0;
    return divisor ? Math.round(value / divisor * 100) / 100 : null;
  };
  return guide.sizes.flatMap((label, index) => {
    const size = normalizeSize(label);
    const w = measurement(width, index);
    const l = measurement(length, index);
    return sizes.includes(size) && w !== null && l !== null ? [{ size, width: w, length: l }] : [];
  });
}

function mapProduct(product: Product, guide: SizeGuide | null) {
  const sizesById = new Map(product.options.find(({ type }) => type === "size")?.values.map(({ id, title }) => [id, normalizeSize(title)]));
  const colorsById = new Map(product.options.find(({ type }) => type === "color")?.values.map((value) => [value.id, value]));
  const variants = product.variants.flatMap((variant) => {
    const size = variant.options.map((id) => sizesById.get(id)).find((value) => value !== undefined);
    if (!variant.is_enabled || !size || !sizes.includes(size)) return [];
    const color = variant.options.map((id) => colorsById.get(id)).find((value) => value !== undefined);
    if (!color || variant.price <= 0) throw new Error(`Missing color or retail price for Printify variant ${variant.id}.`);
    return [{
      sku: `PRINTIFY-${product.id}-${variant.id}`, color: color.title, colorHex: color.colors?.find((hex) => /^#[\da-f]{6}$/i.test(hex)) ?? "#808080", size,
      priceUsd: usd(variant.price), baseCostUsd: usd(variant.cost), providerProductId: product.id,
      providerVariantId: variant.id, inStock: variant.is_available,
    }];
  });
  if (new Set(variants.map(({ color, size }) => JSON.stringify([color, size]))).size !== variants.length) throw new Error(`Printify product ${product.id} has repeated color/size combinations that this storefront cannot represent.`);
  const mockups = product.images
    .map(({ src, position, ...image }) => {
      const url = new URL(src);
      const path = printifyImagePaths[url.hostname];
      if (url.protocol !== "https:" || url.port || url.username || url.password || typeof path !== "string" || !url.pathname.startsWith(path)) throw new Error(`Unrecognized mockup URL for Printify product ${product.id}.`);
      const isBack = position?.toLowerCase() === "back" || /^back(?:-\d+)?$/i.test(url.searchParams.get("camera_label") ?? "");
      return { src, isBack, ...image };
    })
    .sort((a, b) => Number(b.isBack) - Number(a.isBack) || Number(!!b.is_default) - Number(!!a.is_default) || Number(!!b.is_selected_for_publishing) - Number(!!a.is_selected_for_publishing) || (a.order ?? Infinity) - (b.order ?? Infinity));
  const images = [...new Set(mockups.map(({ src }) => src))];
  if (variants.length && !images.length) throw new Error(`Printify product ${product.id} has no mockup images.`);
  const description = convert(product.description, { wordwrap: false, selectors: [{ selector: "a", options: { ignoreHref: true } }, { selector: "img", format: "skip" }] }).trim();
  const titleSlug = product.title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/, "");
  return {
    slug: titleSlug || `printify-${product.id}`, variants, hasBackMockup: mockups.some(({ isBack }) => isBack),
    data: { title: product.title, description, images, sizeChartJson: chartFromGuide(guide), isActive: variants.some((variant) => variant.inStock) },
  };
}

async function main() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const database = z.url({ protocol: /^postgres(ql)?$/, hostname: /\.neon\.tech$/i }).safeParse(process.env.DATABASE_URL);
  const token = process.env.PRINTIFY_API_TOKEN?.trim();
  const shop = process.env.PRINTIFY_SHOP_ID?.trim();
  if (!database.success || !token || !shop || !/^\d+$/.test(shop)) throw new Error("Set DATABASE_URL (Neon), PRINTIFY_API_TOKEN and numeric PRINTIFY_SHOP_ID before syncing.");
  if (process.argv.slice(2).some((arg) => arg !== "--dry-run")) throw new Error("Usage: npm run db:sync-printify or npm run db:preview-printify");
  const get = async (path: string, optional = false) => {
    const response = await fetch(`https://api.printify.com${path}`, {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "NodeJS-POD-Storefront", Accept: "application/json" },
      redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (optional && (response.status === 403 || response.status === 404)) return null;
    if (!response.ok) throw new Error(`Printify GET ${path.split("?")[0]} returned HTTP ${response.status}.`);
    return response.json() as Promise<unknown>;
  };
  const products = new Map<string, Product>();
  for (let page = 1; ; page++) {
    const result = pageSchema.parse(await get(`/v1/shops/${shop}/products.json?limit=50&page=${page}`));
    if (result.current_page !== page) throw new Error("Unexpected Printify pagination response.");
    for (const product of result.data) if (!product.is_deleted) products.set(product.id, product);
    if (page >= result.last_page) break;
  }

  const guides = new Map<number, SizeGuide | null>();
  const mapped: (ReturnType<typeof mapProduct> & { id: string })[] = [];
  for (const [id, product] of products) {
    if (!guides.has(product.blueprint_id)) {
      const guide = await get(`/v1/catalog/blueprints/${product.blueprint_id}/size_guide.json`, true);
      guides.set(product.blueprint_id, guide === null ? null : guideSchema.parse(guide));
    }
    mapped.push({ id, ...mapProduct(product, guides.get(product.blueprint_id) ?? null) });
  }
  const dryRun = process.argv.includes("--dry-run") || process.env.npm_config_dry_run === "true";
  if (!dryRun && mapped.length) {
    const db = new PrismaClient({ datasourceUrl: database.data });
    try {
      await db.$transaction(async (tx) => {
        // Serialize catalog runs so overlapping invocations cannot create duplicate products.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(61951103)`;
        for (const { id, slug, variants, data } of mapped) {
          // A manual provider ID on a seeded variant is not ownership of a synced product.
          const matches = await tx.product.findMany({ where: { variants: { some: { providerProductId: id, sku: { startsWith: `PRINTIFY-${id}-` } } } }, take: 2, select: { id: true } });
          if (matches.length > 1) throw new Error(`Printify product ${id} has multiple sync-managed records.`);
          const existing = matches[0];
          if (!existing && !variants.length) continue;
          const product = existing
            ? await tx.product.update({ where: { id: existing.id }, data })
            : await tx.product.create({ data: { ...data, slug: await tx.product.findUnique({ where: { slug }, select: { id: true } }) ? `${slug}-${id.toLowerCase()}` : slug } });
          await tx.productVariant.updateMany({ where: { productId: product.id, providerProductId: id, providerVariantId: { notIn: variants.map((variant) => variant.providerVariantId) } }, data: { inStock: false } });
          for (const variant of variants) {
            const previous = await tx.productVariant.findFirst({ where: { productId: product.id, providerProductId: id, providerVariantId: variant.providerVariantId }, select: { id: true } });
            if (previous) {
              // Preserve the local row ID referenced by historical orders.
              await tx.productVariant.update({ where: { id: previous.id }, data: variant });
            } else await tx.productVariant.create({ data: { ...variant, productId: product.id } });
          }
        }
      }, { timeout: 60_000 });
    } finally { await db.$disconnect(); }
  }
  console.log(`${dryRun ? "Dry run: found" : "Synced to Neon:"} ${mapped.filter(({ variants }) => variants.length).length} products with enabled S–2XL variants (${products.size} in shop).`);
  for (const { data, variants, hasBackMockup } of mapped) console.log(`- ${data.title}: ${variants.length} variants (${variants.filter((variant) => variant.inStock).length} available), ${data.images.length} mockups, ${hasBackMockup ? "back cover" : "no back mockup; using Printify default order"}`);
}

main().catch((error: unknown) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError || error instanceof Prisma.PrismaClientInitializationError) {
    console.error("Printify sync database error:", error instanceof Prisma.PrismaClientKnownRequestError ? error.code : error.errorCode ?? error.name);
  } else console.error("Printify sync failed:", error instanceof z.ZodError ? error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ") : error instanceof Error ? error.message : "Unknown error.");
  process.exitCode = 1;
});
