"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countries, shippingFormSchema, type ShippingDetails } from "@/lib/checkout";

const fields = [
  { key: "name", label: "Full name", auto: "name", group: "customer", max: 100 },
  { key: "email", label: "Email", auto: "email", group: "customer", max: 254, type: "email" },
  { key: "line1", label: "Street address", auto: "address-line1", group: "address", max: 120 },
  { key: "line2", label: "Apartment, suite, etc. (optional)", auto: "address-line2", group: "address", max: 120 },
  { key: "city", label: "City", auto: "address-level2", group: "address", max: 80 },
  { key: "state", label: "State / province", auto: "address-level1", group: "address", max: 80 },
  { key: "postalCode", label: "ZIP / postal code", auto: "postal-code", group: "address", max: 20 },
] as const;

export function ShippingForm({ details, busy, onConfirm, onEdit }: { details: ShippingDetails | null; busy: boolean; onConfirm: (details: ShippingDetails) => void; onEdit: () => void }) {
  const [country, setCountry] = useState(details?.address.countryCode ?? "US");
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (key: string) => String(values.get(key) ?? "");
    const result = shippingFormSchema.safeParse({ customer: { name: value("name"), email: value("email") }, address: { line1: value("line1"), line2: value("line2"), city: value("city"), state: value("state"), postalCode: value("postalCode"), countryCode: value("countryCode") } });
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map(({ path, message }) => [path.at(-1), message])));
      const first = result.error.issues[0]?.path.at(-1);
      if (typeof first === "string") (event.currentTarget.elements.namedItem(first) as HTMLInputElement | null)?.focus();
      return;
    }
    setErrors({});
    onConfirm(result.data);
  }
  return <form onSubmit={validate} noValidate className="space-y-4"><h2 className="text-xl font-bold">Shipping address</h2>
    <fieldset disabled={!!details || busy} className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="countryCode">Country</Label>
        <select id="countryCode" name="countryCode" autoComplete="country" value={country} onChange={(event) => setCountry(event.target.value)} className="h-10 w-full border bg-white px-3 text-base sm:text-sm">
          {Object.entries(countries).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </div>
      {fields.map((field) => {
        const { key, label, auto, max } = field;
        const optional = key === "line2" || (key === "state" && country !== "US");
        return <div key={key} className={`space-y-1.5 ${["line1", "line2"].includes(key) ? "sm:col-span-2" : ""}`}><Label htmlFor={key}>{key === "state" ? country === "US" ? "State code (e.g. CA)" : "State / province (optional)" : label}</Label>
          <Input id={key} name={key} autoComplete={auto} maxLength={key === "state" && country === "US" ? 2 : max} type={"type" in field ? field.type : "text"} required={!optional} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${key}-error` : undefined} />
          {errors[key] && <p id={`${key}-error`} role="alert" className="text-sm text-red-800">{errors[key]}</p>}
        </div>;
      })}
    </fieldset>
    {details ? <Button type="button" variant="outline" disabled={busy} onClick={onEdit}>Edit shipping address</Button> : <Button type="submit" disabled={busy}>Confirm shipping address</Button>}
  </form>;
}
