// The store's clock. Dates are stored in UTC; every date shown or typed (reports, offers, banners, emails) uses this
// time zone. Set NEXT_PUBLIC_STORE_TIMEZONE to an IANA name such as "Australia/Sydney"; the default is UTC.
function readZone(): string {
  const tz = process.env.NEXT_PUBLIC_STORE_TIMEZONE?.trim();
  if (!tz) return "UTC";
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return tz; } catch { return "UTC"; }
}
export const STORE_TZ = readZone();
/** Short label for form fields: "UTC", "Sydney time". */
export const STORE_TZ_LABEL = STORE_TZ === "UTC" ? "UTC" : `${STORE_TZ.split("/").pop()!.replace(/_/g, " ")} time`;
export const DATE_LOCALE = "en-GB";

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: STORE_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
/** The store's wall clock at that moment, as if it were UTC (milliseconds). */
function wall(at: number): number {
  const p = Object.fromEntries(clock.formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** "2026-12-30" or "2026-12-30T18:30" on the store's clock -> the moment it means. Handles daylight saving. Invalid Date for bad input. */
export function fromStoreTime(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!m) return new Date(NaN);
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0));
  if (new Date(want).toISOString().slice(0, 10) !== value.slice(0, 10)) return new Date(NaN); // e.g. 31 February
  let at = want;
  for (let i = 0; i < 2; i++) at += want - wall(at);
  return new Date(at);
}
/** A moment -> "2026-12-30T18:30" on the store's clock (the value a datetime-local input needs). */
export const toStoreInput = (d: Date | string | number) => new Date(wall(new Date(d).getTime())).toISOString().slice(0, 16);
/** A moment -> "2026-12-30" on the store's clock. */
export const storeDay = (d: Date | string | number = Date.now()) => toStoreInput(d).slice(0, 10);
/** Calendar arithmetic on a day: addDays("2026-12-31", 1) -> "2027-01-01". */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
