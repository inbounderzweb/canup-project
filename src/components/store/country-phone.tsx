"use client";

import type { InputHTMLAttributes } from "react";
import { getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js/max";
import { COUNTRIES, DEFAULT_COUNTRY, isCountry, type Country } from "@/lib/countries";
import { checkPhone } from "@/lib/validate";

/** Phone number with its country code. `country` + `value` are what the customer sees; toE164() turns them into the stored number. */
export type PhoneValue = { country: Country; number: string };

/** Stored "+61412345678" -> the two parts of the field. */
export function splitPhone(stored: string | null | undefined, fallback: string = DEFAULT_COUNTRY): PhoneValue {
  const p = stored ? parsePhoneNumberFromString(stored) : undefined;
  if (p?.country && isCountry(p.country)) return { country: p.country, number: p.formatNational() };
  return { country: isCountry(fallback) ? fallback : DEFAULT_COUNTRY, number: stored ?? "" };
}
/** "+61412345678" when valid; otherwise what was typed, so the server can explain what is wrong. */
export function toE164({ country, number }: PhoneValue): string {
  const r = checkPhone(number, country);
  if (r.ok) return r.phone.replace(/[^+\d]/g, "");
  return number.trim().startsWith("+") || !number.trim() ? number : `+${getCountryCallingCode(country)} ${number}`;
}

/** Country list for an address. Starts blank so nobody ships to a preselected country by mistake. */
export function CountryOptions({ countries = COUNTRIES }: { countries?: { code: string; name: string }[] }) {
  return <><option value="">Select country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</>;
}

export function PhoneField({ value, onChange, className, ...input }: { value: PhoneValue; onChange: (v: PhoneValue) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const typed = (v: string) => {
    if (v.startsWith("+")) { // pasted or autofilled with a country code: move the code into the picker
      const p = parsePhoneNumberFromString(v);
      if (p?.isValid() && p.country && isCountry(p.country)) return onChange({ country: p.country, number: p.formatNational() });
    }
    onChange({ ...value, number: v });
  };
  return (
    <div className="flex gap-2">
      <div className={`relative !w-auto shrink-0 ${className}`}>
        <span aria-hidden="true" className="whitespace-nowrap">{value.country} +{getCountryCallingCode(value.country)} <span className="text-[9px]">▼</span></span>
        <select aria-label="Phone country code" autoComplete="tel-country-code" value={value.country} onChange={(e) => onChange({ ...value, country: e.target.value as Country })} className="absolute inset-0 w-full cursor-pointer opacity-0">
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} (+{getCountryCallingCode(c.code)})</option>)}
        </select>
      </div>
      <input {...input} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={24} value={value.number} onChange={(e) => typed(e.target.value)} className={`${className} min-w-0 flex-1`} />
    </div>
  );
}
