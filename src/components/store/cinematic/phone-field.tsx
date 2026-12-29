"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

const flag = (c: string) => String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0)));

/**
 * Country code picker + national number. The closed picker shows only flag and code; the list shows country names.
 * A number typed or autofilled with "+<code>" moves its country into the picker.
 */
export function PhoneInput({ country, onCountry, value, onValue, className, ...input }: {
  country: CountryCode; onCountry: (c: CountryCode) => void; value: string; onValue: (v: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  // Country names are built after mount: server and browser can spell them differently.
  const [countries, setCountries] = useState<{ code: CountryCode; name: string }[]>([]);
  useEffect(() => {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    const list = getCountries().map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
    /* eslint-disable react-hooks/set-state-in-effect -- one-time, browser-only data */
    setCountries(list);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const change = (v: string) => {
    if (v.startsWith("+")) {
      const p = parsePhoneNumberFromString(v);
      if (p?.isValid() && p.country) { onCountry(p.country); onValue(p.nationalNumber); return; }
    }
    onValue(v);
  };

  return (
    <div className="flex items-end gap-3">
      <div className="relative shrink-0 border-b border-white/20 pt-6 pb-2.5 focus-within:border-gold">
        <span aria-hidden="true" className="flex items-center gap-1.5 text-[15px] whitespace-nowrap text-white">{flag(country)} +{getCountryCallingCode(country)} <span className="text-[9px] text-silver-dim">▼</span></span>
        <select name="phoneCountry" aria-label="Country code" autoComplete="tel-country-code" value={country} onChange={(e) => onCountry(e.target.value as CountryCode)}
          className="absolute inset-0 w-full cursor-pointer opacity-0 [&>option]:bg-coal-800 [&>option]:text-white">
          {countries.length === 0 && <option value={country}>{country}</option>}
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name} (+{getCountryCallingCode(c.code)})</option>)}
        </select>
      </div>
      <input {...input} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={24} value={value} onChange={(e) => change(e.target.value)} className={`${className} min-w-0 flex-1`} />
    </div>
  );
}
