import { DATE_LOCALE, STORE_TZ } from "./time";

export const fmtDate = (d: string | Date, time = false) => new Intl.DateTimeFormat(DATE_LOCALE, { dateStyle: "medium", ...(time ? { timeStyle: "short" } : {}), timeZone: STORE_TZ }).format(new Date(d));

/** Category names always start each word with a capital, whatever case they were entered in. */
export const capFirst = (s: string) => s.replace(/(^|[\s(/-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
