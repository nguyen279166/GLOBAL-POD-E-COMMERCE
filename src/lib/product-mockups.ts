export const mockupVariantId = (image: string) => image.match(/^https:\/\/images(?:-api)?\.printify\.com\/mockup\/[^/]+\/(\d+)\//)?.[1];

type MockupVariant = { color: string; inStock: boolean; providerVariantId: number };

export function initialProductVariant<T extends MockupVariant>(variants: readonly T[], cover?: string): T | undefined {
  const coverId = mockupVariantId(cover ?? "");
  const coverColor = variants.find(({ providerVariantId }) => String(providerVariantId) === coverId)?.color;
  return variants.find((variant) => variant.inStock && variant.color === coverColor)
    ?? variants.find((variant) => variant.inStock)
    ?? variants[0];
}

export function prioritizeBackCover(images: string[], variants: MockupVariant[], color?: string) {
  if (!color || !variants.some((variant) => variant.color === color && variant.inStock)) return images;
  const variantIds = new Set(variants.filter((variant) => variant.color === color).map(({ providerVariantId }) => String(providerVariantId)));
  const coverIndex = images.findIndex((image) => {
    const id = mockupVariantId(image);
    return id && variantIds.has(id) && /^back(?:-\d+)?$/i.test(new URL(image).searchParams.get("camera_label") ?? "");
  });
  return coverIndex > 0 ? [images[coverIndex], ...images.slice(0, coverIndex), ...images.slice(coverIndex + 1)] : images;
}

export function cardPreviewImages(images: string[], variants: MockupVariant[], color?: string): [string | undefined, string | undefined] {
  const ordered = prioritizeBackCover(images, variants, color);
  const cover = ordered[0];
  if (!cover || ordered.length < 2) return [cover, undefined];
  const rest = ordered.slice(1);
  if (color && variants.some((variant) => variant.color === color && variant.inStock)) {
    const variantIds = new Set(variants.filter((variant) => variant.color === color).map(({ providerVariantId }) => String(providerVariantId)));
    const front = rest.find((image) => {
      const id = mockupVariantId(image);
      return id && variantIds.has(id) && /^front(?:-\d+)?$/i.test(new URL(image).searchParams.get("camera_label") ?? "");
    });
    if (front) return [cover, front];
    const sameColor = rest.find((image) => {
      const id = mockupVariantId(image);
      return Boolean(id && variantIds.has(id));
    });
    if (sameColor) return [cover, sameColor];
  }
  return [cover, rest[0]];
}
