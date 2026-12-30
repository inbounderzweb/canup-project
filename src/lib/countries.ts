import type { CountryCode } from "libphonenumber-js/max";

/** Every country and territory the store can ship to, by ISO code. Names are fixed here (not from Intl) so server and browser always agree. */
const NAMES = {
  AF: "Afghanistan", AX: "Åland Islands", AL: "Albania", DZ: "Algeria", AS: "American Samoa", AD: "Andorra", AO: "Angola", AI: "Anguilla",
  AG: "Antigua and Barbuda", AR: "Argentina", AM: "Armenia", AW: "Aruba", AU: "Australia", AT: "Austria", AZ: "Azerbaijan", BS: "Bahamas",
  BH: "Bahrain", BD: "Bangladesh", BB: "Barbados", BY: "Belarus", BE: "Belgium", BZ: "Belize", BJ: "Benin", BM: "Bermuda", BT: "Bhutan",
  BO: "Bolivia", BA: "Bosnia and Herzegovina", BW: "Botswana", BR: "Brazil", IO: "British Indian Ocean Territory", VG: "British Virgin Islands",
  BN: "Brunei", BG: "Bulgaria", BF: "Burkina Faso", BI: "Burundi", KH: "Cambodia", CM: "Cameroon", CA: "Canada", CV: "Cape Verde",
  BQ: "Caribbean Netherlands", KY: "Cayman Islands", CF: "Central African Republic", TD: "Chad", CL: "Chile", CN: "China", CX: "Christmas Island",
  CC: "Cocos (Keeling) Islands", CO: "Colombia", KM: "Comoros", CD: "Congo (DRC)", CG: "Congo (Republic)", CK: "Cook Islands", CR: "Costa Rica",
  CI: "Côte d’Ivoire", HR: "Croatia", CU: "Cuba", CW: "Curaçao", CY: "Cyprus", CZ: "Czechia", DK: "Denmark", DJ: "Djibouti", DM: "Dominica",
  DO: "Dominican Republic", EC: "Ecuador", EG: "Egypt", SV: "El Salvador", GQ: "Equatorial Guinea", ER: "Eritrea", EE: "Estonia", SZ: "Eswatini",
  ET: "Ethiopia", FK: "Falkland Islands", FO: "Faroe Islands", FJ: "Fiji", FI: "Finland", FR: "France", GF: "French Guiana", PF: "French Polynesia",
  GA: "Gabon", GM: "Gambia", GE: "Georgia", DE: "Germany", GH: "Ghana", GI: "Gibraltar", GR: "Greece", GL: "Greenland", GD: "Grenada",
  GP: "Guadeloupe", GU: "Guam", GT: "Guatemala", GG: "Guernsey", GN: "Guinea", GW: "Guinea-Bissau", GY: "Guyana", HT: "Haiti", HN: "Honduras",
  HK: "Hong Kong", HU: "Hungary", IS: "Iceland", IN: "India", ID: "Indonesia", IR: "Iran", IQ: "Iraq", IE: "Ireland", IM: "Isle of Man", IL: "Israel",
  IT: "Italy", JM: "Jamaica", JP: "Japan", JE: "Jersey", JO: "Jordan", KZ: "Kazakhstan", KE: "Kenya", KI: "Kiribati", XK: "Kosovo", KW: "Kuwait",
  KG: "Kyrgyzstan", LA: "Laos", LV: "Latvia", LB: "Lebanon", LS: "Lesotho", LR: "Liberia", LY: "Libya", LI: "Liechtenstein", LT: "Lithuania",
  LU: "Luxembourg", MO: "Macao", MG: "Madagascar", MW: "Malawi", MY: "Malaysia", MV: "Maldives", ML: "Mali", MT: "Malta", MH: "Marshall Islands",
  MQ: "Martinique", MR: "Mauritania", MU: "Mauritius", YT: "Mayotte", MX: "Mexico", FM: "Micronesia", MD: "Moldova", MC: "Monaco", MN: "Mongolia",
  ME: "Montenegro", MS: "Montserrat", MA: "Morocco", MZ: "Mozambique", MM: "Myanmar", NA: "Namibia", NR: "Nauru", NP: "Nepal", NL: "Netherlands",
  NC: "New Caledonia", NZ: "New Zealand", NI: "Nicaragua", NE: "Niger", NG: "Nigeria", NU: "Niue", NF: "Norfolk Island", KP: "North Korea",
  MK: "North Macedonia", MP: "Northern Mariana Islands", NO: "Norway", OM: "Oman", PK: "Pakistan", PW: "Palau", PS: "Palestine", PA: "Panama",
  PG: "Papua New Guinea", PY: "Paraguay", PE: "Peru", PH: "Philippines", PL: "Poland", PT: "Portugal", PR: "Puerto Rico", QA: "Qatar", RE: "Réunion",
  RO: "Romania", RU: "Russia", RW: "Rwanda", WS: "Samoa", SM: "San Marino", ST: "São Tomé and Príncipe", SA: "Saudi Arabia", SN: "Senegal",
  RS: "Serbia", SC: "Seychelles", SL: "Sierra Leone", SG: "Singapore", SX: "Sint Maarten", SK: "Slovakia", SI: "Slovenia", SB: "Solomon Islands",
  SO: "Somalia", ZA: "South Africa", KR: "South Korea", SS: "South Sudan", ES: "Spain", LK: "Sri Lanka", BL: "St. Barthélemy", SH: "St. Helena",
  KN: "St. Kitts and Nevis", LC: "St. Lucia", MF: "St. Martin", PM: "St. Pierre and Miquelon", VC: "St. Vincent and Grenadines", SD: "Sudan",
  SR: "Suriname", SJ: "Svalbard and Jan Mayen", SE: "Sweden", CH: "Switzerland", SY: "Syria", TW: "Taiwan", TJ: "Tajikistan", TZ: "Tanzania",
  TH: "Thailand", TL: "Timor-Leste", TG: "Togo", TK: "Tokelau", TO: "Tonga", TT: "Trinidad and Tobago", TN: "Tunisia", TR: "Türkiye",
  TM: "Turkmenistan", TC: "Turks and Caicos Islands", TV: "Tuvalu", VI: "U.S. Virgin Islands", UG: "Uganda", UA: "Ukraine",
  AE: "United Arab Emirates", GB: "United Kingdom", US: "United States", UY: "Uruguay", UZ: "Uzbekistan", VU: "Vanuatu", VA: "Vatican City",
  VE: "Venezuela", VN: "Vietnam", WF: "Wallis and Futuna", EH: "Western Sahara", YE: "Yemen", ZM: "Zambia", ZW: "Zimbabwe",
} as const;

export type Country = keyof typeof NAMES & CountryCode;
export const COUNTRIES = (Object.entries(NAMES) as [Country, string][]).map(([code, name]) => ({ code, name }));
/** Preselected in phone fields only. Addresses always ask for the country. */
export const DEFAULT_COUNTRY: Country = "AU";

export const isCountry = (code: string): code is Country => Object.hasOwn(NAMES, code);
export const countryName = (code: string | null | undefined): string => (code && isCountry(code) ? NAMES[code] : (code ?? ""));

/** Places that do not use postal codes: the field is optional there. */
const NO_POSTAL = new Set("AE AG AO AW BF BI BJ BO BQ BS BW BZ CD CF CG CI CK CM CW DJ DM ER FJ GA GD GH GM GQ GY HK JM KI KM KN KP LC ML MO MR MW NR NU QA RW SB SC SL SR ST SX SY TD TG TK TL TO TV UG VU YE ZW".split(" "));
/** Places where a parcel needs a state, province or territory. */
const NEEDS_STATE = new Set(["US", "CA", "AU", "BR", "MX"]);
export const postalRequired = (country: string) => !NO_POSTAL.has(country);
export const stateRequired = (country: string) => NEEDS_STATE.has(country);

const POSTAL: Partial<Record<Country, [RegExp, string]>> = {
  US: [/^\d{5}(-\d{4})?$/, "Enter a valid ZIP code, e.g. 10001"],
  CA: [/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i, "Enter a valid postal code, e.g. K1A 0B1"],
  GB: [/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, "Enter a valid postcode, e.g. SW1A 1AA"],
  AU: [/^\d{4}$/, "Enter a valid 4-digit postcode, e.g. 2000"],
  NZ: [/^\d{4}$/, "Enter a valid 4-digit postcode, e.g. 1010"],
};
const ANY_POSTAL = /^[A-Z0-9]([A-Z0-9 -]{0,10}[A-Z0-9])?$/i;

/** Error message for a postal code in that country, or null when it is fine. */
export function postalError(country: string, value: string): string | null {
  const v = value.trim();
  if (!v) return postalRequired(country) ? "Enter the postal code" : null;
  const rule = isCountry(country) ? POSTAL[country] : undefined;
  if (rule) return rule[0].test(v) ? null : rule[1];
  return ANY_POSTAL.test(v) ? null : "Enter a valid postal code";
}

type AddressLines = { line1?: string | null; line2?: string | null; landmark?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; country?: string | null };
/** An address as display lines, leaving out whatever is empty. */
export function addressLines(a: AddressLines): string[] {
  const join = (parts: (string | null | undefined)[], sep: string) => parts.map((p) => p?.trim()).filter(Boolean).join(sep);
  return [join([a.line1, a.line2, a.landmark], ", "), join([join([a.city, a.state], ", "), a.postalCode], " "), countryName(a.country)].filter(Boolean);
}
