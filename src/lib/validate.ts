// Contact-detail checks shared by the enquiry form (browser) and its server action, so both always agree.
import { parsePhoneNumberFromString, getCountryCallingCode, type CountryCode } from "libphonenumber-js/max";

/** Error message for an email address, or null when it is well formed. (Whether the mailbox exists can't be known.) */
export function emailError(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter your email address.";
  if (!v.includes("@")) return "Email needs an @, e.g. name@company.com.";
  const [local, domain, ...rest] = v.split("@");
  const ok = v.length <= 254 && !rest.length && !!local && !!domain
    && /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local) && !/^\.|\.$|\.\./.test(local)
    && /^([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(domain);
  return ok ? null : "Enter a valid email address, e.g. name@company.com.";
}

const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.con": "yahoo.com", "hotmial.com": "hotmail.com", "hotmail.con": "hotmail.com", "outlok.com": "outlook.com", "outlook.con": "outlook.com",
};
/** "Did you mean …?" for a common misspelling of a mail provider, else null. */
export function emailSuggestion(value: string): string | null {
  const [local, domain] = value.trim().split("@");
  const fix = domain ? TYPOS[domain.toLowerCase()] : undefined;
  return local && fix ? `${local}@${fix}` : null;
}

/** The number in international form ("+61 412 345 678") if it is valid for that country, else an error message. */
export function checkPhone(value: string, country: CountryCode): { ok: true; phone: string } | { ok: false; error: string } {
  const v = value.trim();
  if (!v) return { ok: false, error: "Enter your phone number." };
  if (!/^\+?[\d\s().-]+$/.test(v)) return { ok: false, error: "Use digits only, e.g. 412 345 678." };
  const p = parsePhoneNumberFromString(v, country);
  if (p?.isValid()) return { ok: true, phone: p.formatInternational() };
  const code = v.startsWith("+") ? "" : ` for +${getCountryCallingCode(country)}`;
  return { ok: false, error: `That isn’t a valid phone number${code}. Check the digits and country code.` };
}

/** Australian Business Number (optional field): empty is fine; otherwise 11 digits that pass the official check. */
export function abnError(value: string): string | null {
  const v = value.replace(/\s/g, "");
  if (!v) return null;
  if (!/^\d{11}$/.test(v)) return "An ABN has 11 digits, e.g. 51 824 753 556.";
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const sum = weights.reduce((t, w, i) => t + w * (Number(v[i]) - (i === 0 ? 1 : 0)), 0);
  return sum % 89 === 0 ? null : "That ABN isn’t valid. Check the digits.";
}
/** "51824753556" -> "51 824 753 556" */
export const formatAbn = (value: string) => value.replace(/\s/g, "").replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");

/** Password rules for customer accounts. 72 bytes is the most bcrypt reads; anything longer would be cut silently. */
export function passwordError(value: string): string | null {
  if (value.length < 8) return "Use at least 8 characters.";
  if (new TextEncoder().encode(value).length > 72) return "That password is too long (72 characters max).";
  if (/^(.)\1+$/.test(value) || ["password", "password1", "12345678", "123456789", "qwertyui", "qwerty123"].includes(value.toLowerCase())) return "That password is too easy to guess.";
  return null;
}

/** A newly chosen password and its repeat. */
export function newPasswordError(password: unknown, confirm: unknown): string | null {
  const p = String(password ?? "");
  return passwordError(p) ?? (p === String(confirm ?? "") ? null : "The two passwords don't match.");
}
