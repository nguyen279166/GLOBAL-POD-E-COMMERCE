export const mockupVariantId = (image: string) => image.match(/^https:\/\/images(?:-api)?\.printify\.com\/mockup\/[^/]+\/(\d+)\//)?.[1];

type MockupVariant = { color: string; inStock: boolean; providerVariantId: number };

export function prioritizeBackCover(images: string[], variants: MockupVariant[], color?: string) {
  if (!color || !variants.some((variant) => variant.color === color && variant.inStock)) return images;
  const variantIds = new Set(variants.filter((variant) => variant.color === color).map(({ providerVariantId }) => String(providerVariantId)));
  const coverIndex = images.findIndex((image) => {
    const id = mockupVariantId(image);
    return id && variantIds.has(id) && /^back(?:-\d+)?$/i.test(new URL(image).searchParams.get("camera_label") ?? "");
  });
  return coverIndex > 0 ? [images[coverIndex], ...images.slice(0, coverIndex), ...images.slice(coverIndex + 1)] : images;
}
