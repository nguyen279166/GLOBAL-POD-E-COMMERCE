import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const products = [
  { slug: "works-on-my-machine", title: "Works on My Machine", description: "The unofficial QA stamp of approval. A clean terminal-inspired print for the bug that only happens in production." },
  { slug: "ship-it", title: "Ship It", description: "Less overthinking, more shipping. A quiet nod to the green checks, late merges, and very good deploys." },
  { slug: "dark-mode", title: "Dark Mode", description: "Your editor is already on the dark side. Now your everyday tee is, too." },
] as const;
const sizeChartJson = [
  { size: "S", width: 18, length: 28 }, { size: "M", width: 20, length: 29 },
  { size: "L", width: 22, length: 30 }, { size: "XL", width: 24, length: 31 },
  { size: "2XL", width: 26, length: 32 },
];

async function seed() {
  for (const [productIndex, data] of products.entries()) {
    const images = ["black", "white"].map((color) => `/products/${data.slug}-${color}.svg`);
    const product = await db.product.upsert({ where: { slug: data.slug }, create: { ...data, images, sizeChartJson }, update: {} });
    for (const [colorIndex, [color, colorHex]] of [["Black", "#171717"], ["White", "#ffffff"]].entries()) {
      for (const [sizeIndex, { size }] of sizeChartJson.entries()) {
        const sku = `${data.slug}-${color}-${size}`.toUpperCase();
        await db.productVariant.upsert({
          where: { sku }, update: {},
          create: { productId: product.id, sku, size, color, colorHex, priceUsd: size === "2XL" ? "27.99" : "24.99", baseCostUsd: size === "2XL" ? "12.50" : "10.25", providerProductId: `demo-${data.slug}`, providerVariantId: 10000 + productIndex * 100 + colorIndex * 10 + sizeIndex },
        });
      }
    }
  }
}

seed().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
