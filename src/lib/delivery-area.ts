import { COUNTRIES, countryName, isCountry } from "./countries";

/**
 * Where the store delivers. Stored as one admin setting; used by the admin form, the checkout screen and the server.
 *  WORLDWIDE  every country
 *  COUNTRIES  only the chosen countries
 *  EXCLUDE    every country except the chosen ones
 *  POSTAL     only the listed postal codes inside one country; an entry also covers every code that starts with it
 */
export const AREA_MODES = ["WORLDWIDE", "COUNTRIES", "EXCLUDE", "POSTAL"] as const;
export type DeliveryArea = { mode: (typeof AREA_MODES)[number]; countries: string[]; postalCountry: string; postalCodes: string[]; message: string };
export const DEFAULT_AREA: DeliveryArea = { mode: "WORLDWIDE", countries: [], postalCountry: "", postalCodes: [], message: "" };

const tidy = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();
/** Codes are separated by commas or new lines, because some countries' codes contain a space ("SW1A 1AA"). */
export const parsePostalCodes = (raw: string): string[] => [...new Set(raw.split(/[,;\n]+/).map(tidy).filter((s) => /^[A-Z0-9]{1,12}$/.test(s)))];
export const validCountries = (c: string[]) => [...new Set(c.filter(isCountry))];

export function serviceable(a: DeliveryArea, country: string, postalCode: string): boolean {
  if (!country) return true; // nothing chosen yet
  switch (a.mode) {
    case "WORLDWIDE": return true;
    case "COUNTRIES": return a.countries.includes(country);
    case "EXCLUDE": return !a.countries.includes(country);
    case "POSTAL": return country === a.postalCountry && (!postalCode.trim() || a.postalCodes.some((p) => tidy(postalCode).startsWith(p)));
  }
}

/** Countries a customer may choose at checkout. */
export const deliverableCountries = (a: DeliveryArea) => COUNTRIES.filter((c) => serviceable(a, c.code, ""));

const list = (codes: string[]) => (codes.length > 12 ? `${codes.length} countries` : codes.map(countryName).join(", "));
export function areaSummary(a: DeliveryArea): string {
  if (a.mode === "WORLDWIDE") return "We deliver worldwide.";
  if (a.mode === "COUNTRIES") return `We deliver to: ${list(a.countries) || "no countries yet"}.`;
  if (a.mode === "EXCLUDE") return a.countries.length ? `We deliver worldwide except: ${list(a.countries)}.` : "We deliver worldwide.";
  return `We deliver to selected postal codes in ${countryName(a.postalCountry) || "one country"} only.`;
}

export const notServiceableMessage = (a: DeliveryArea) => a.message || "Sorry, we don't deliver to this location yet.";
