import { z } from "zod";
import { MAX_CART_LINES, MAX_QUANTITY } from "@/lib/pricing";

export const countries = {
  US: "United States", CA: "Canada", GB: "United Kingdom", AU: "Australia",
  AT: "Austria", BE: "Belgium", BG: "Bulgaria", HR: "Croatia", CY: "Cyprus", CZ: "Czechia", DK: "Denmark", EE: "Estonia", FI: "Finland", FR: "France", DE: "Germany", GR: "Greece", HU: "Hungary", IE: "Ireland", IT: "Italy", LV: "Latvia", LT: "Lithuania", LU: "Luxembourg", MT: "Malta", NL: "Netherlands", PL: "Poland", PT: "Portugal", RO: "Romania", SK: "Slovakia", SI: "Slovenia", ES: "Spain", SE: "Sweden",
} as const;

const usStates = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const text = (max: number) => z.string().trim().min(1, "Required").max(max);
const code = z.string().trim().toUpperCase();
export const addressSchema = z.object({
  line1: text(120), line2: z.string().trim().max(120).optional(), city: text(80),
  state: z.string().trim().max(80), postalCode: text(20),
  countryCode: code.regex(/^[A-Z]{2}$/).refine((value) => Object.hasOwn(countries, value), "We do not ship to that country yet."),
}).superRefine((address, ctx) => {
  if (address.countryCode !== "US") return;
  if (!usStates.has(address.state.toUpperCase())) ctx.addIssue({ code: "custom", path: ["state"], message: "Enter a valid two-letter US state code." });
  if (!/^\d{5}(-\d{4})?$/.test(address.postalCode)) ctx.addIssue({ code: "custom", path: ["postalCode"], message: "Enter a valid US ZIP code." });
}).transform((address) => ({ ...address, state: address.countryCode === "US" ? address.state.toUpperCase() : address.state }));

export const shippingFormSchema = z.object({
  customer: z.object({ name: text(100), email: z.string().trim().max(254).pipe(z.email()).transform((value) => value.toLowerCase()) }),
  address: addressSchema,
});
export const checkoutSchema = shippingFormSchema.extend({
  acceptedTotalCents: z.number().int().nonnegative().max(999_999_999),
  items: z.array(z.object({ variantId: z.string().min(1).max(80), quantity: z.number().int().min(1).max(MAX_QUANTITY) })).min(1).max(MAX_CART_LINES)
    .refine((items) => new Set(items.map((item) => item.variantId)).size === items.length, "Duplicate cart items."),
});
export const captureSchema = z.object({ paypalOrderId: z.string().regex(/^[A-Za-z0-9-]{1,100}$/) });

export type ShippingDetails = z.infer<typeof shippingFormSchema>;
export type ShippingAddress = z.infer<typeof addressSchema>;
