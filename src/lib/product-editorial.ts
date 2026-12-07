type ProductEditorial = {
  name: string;
  type: string;
  intro: string;
  coverColor?: string;
  details: string[];
  care: string[];
};

const teeCare = [
  "Machine wash cold (30°C / 90°F max). Use non-chlorine bleach only when needed.",
  "Tumble dry low. Iron or steam on medium heat. Do not dry clean.",
];

// Storefront copy is kept separate from titles and descriptions synced by Printify.
export const productEditorial: Readonly<Partial<Record<string, ProductEditorial>>> = {
  "i-test-in-production-funny-programmer-t-shirt": {
    name: "I Test in Production",
    type: "Graphic Tee",
    intro: "A quiet front. A very honest back.",
    coverColor: "Black",
    details: [
      "Small _STACKWEAR mark on the chest; “I TEST IN PRODUCTION!” printed on the back.",
      "Lightweight Airlume combed and ring-spun cotton. Fiber content varies by color.",
      "Classic crew neck and retail fit, with side seams to hold its shape.",
    ],
    care: teeCare,
  },
  "no-deploys-on-fridays-hoodie": {
    name: "No Deploys on Fridays",
    type: "Graphic Hoodie",
    intro: "A fleece layer for when the deploy window is closed.",
    coverColor: "Black",
    details: [
      "Cotton-blend fleece: 50% cotton, 50% polyester.",
      "Classic fit with ribbed cuffs and a front kangaroo pocket.",
      "Double-lined hood with a matching drawcord.",
    ],
    care: [
      "Machine wash cold (30°C / 90°F max). Use non-chlorine bleach only when needed.",
      "Tumble dry on medium. Iron or steam on low heat. Do not dry clean.",
    ],
  },
  "vibe-coded-in-production-t-shirt-software-developer-typography": {
    name: "Vibe Coded in Production",
    type: "Graphic Tee",
    intro: "For the builds that shipped on pure faith.",
    details: [
      "Developer typography with a subtle _STACKWEAR mark.",
      "Lightweight Airlume combed and ring-spun cotton (4.2 oz/yd²). Fiber content varies by color.",
      "Classic crew neck and retail fit, with side seams to hold its shape.",
    ],
    care: teeCare,
  },
};
