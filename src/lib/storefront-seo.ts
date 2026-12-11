import type { Metadata } from "next";

export const storefrontOrigin = "https://www.stackwearstudio.com";
export const storefrontName = "_STACKWEAR";

const defaultCover = {
  url: "/brand/og-cover.png",
  width: 1200,
  height: 630,
  alt: "_STACKWEAR Drop 001 — Developer Tees & Hoodies",
};

const dropCovers: Readonly<Partial<Record<string, string>>> = {
  "no-deploys-on-fridays-hoodie": "no-deploys",
  "i-test-in-production-funny-programmer-t-shirt": "i-test-in-production",
  "vibe-coded-in-production-t-shirt-software-developer-typography": "vibe-coded",
};

export function productSocialImage(slug: string, name: string, galleryCover?: string) {
  const cover = Object.hasOwn(dropCovers, slug) ? dropCovers[slug] : undefined;
  if (cover) return { url: `/brand/og-${cover}.jpg`, width: 1200, height: 630, alt: `${name} by ${storefrontName}` };
  // SVGs are useful in the gallery but aren't supported by all social card renderers.
  if (galleryCover && /^(?:\/(?!\/)|https:\/\/)/i.test(galleryCover) && !/\.svg(?:[?#]|$)/i.test(galleryCover)) {
    return { url: galleryCover, alt: `${name} by ${storefrontName}` };
  }
}

export function socialMetadata({ title, description, url, image = defaultCover, twitterTitle = title, twitterDescription = description }: {
  title: string;
  description: string;
  url: string;
  image?: { url: string; width?: number; height?: number; alt: string };
  twitterTitle?: string;
  twitterDescription?: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", siteName: storefrontName, locale: "en_US", title, description, url, images: [image] },
    twitter: { card: "summary_large_image", title: twitterTitle, description: twitterDescription, images: [image] },
  };
}
