// Unit test of the worldwide rules: countries, postal codes, delivery area and the store clock. No database needed.
// Run: npx tsx scripts/canup/test-worldwide.ts
import assert from "node:assert/strict";
import { addressLines, COUNTRIES, countryName, isCountry, postalError, stateRequired } from "../../src/lib/countries";
import { areaSummary, DEFAULT_AREA, deliverableCountries, parsePostalCodes, serviceable, type DeliveryArea } from "../../src/lib/delivery-area";

let n = 0;
const ok = (m: string) => { n++; console.log("  ✓", m); };
const area = (o: Partial<DeliveryArea>): DeliveryArea => ({ ...DEFAULT_AREA, ...o });

async function main() {
  console.log("Countries");
  assert(COUNTRIES.length > 200); assert.equal(new Set(COUNTRIES.map((c) => c.name)).size, COUNTRIES.length);
  assert(isCountry("AU") && !isCountry("ZZ") && !isCountry("toString")); assert.equal(countryName("US"), "United States"); ok("every country once; unknown codes refused");
  for (const [c, good, bad] of [["US", "10001-1234", "1000"], ["CA", "k1a0b1", "11111"], ["GB", "SW1A 1AA", "12345"], ["AU", "2000", "20000"], ["NZ", "1010", "101"], ["DE", "10115", "@@"]]) { assert.equal(postalError(c, good), null, c); assert(postalError(c, bad), c); }
  assert(postalError("FR", "")); assert.equal(postalError("AE", ""), null); assert.equal(postalError("HK", ""), null); ok("postal codes checked by country; optional where the country has none");
  assert(stateRequired("US") && !stateRequired("SG"));
  assert.deepEqual(addressLines({ line1: "1 A St", city: "Dubai", country: "AE" }), ["1 A St", "Dubai", "United Arab Emirates"]); ok("addresses print without empty parts");

  console.log("Delivery area");
  assert(serviceable(DEFAULT_AREA, "BR", "1")); assert.equal(deliverableCountries(DEFAULT_AREA).length, COUNTRIES.length); ok("worldwide by default");
  const only = area({ mode: "COUNTRIES", countries: ["AU", "NZ"] }); assert(serviceable(only, "NZ", "")); assert(!serviceable(only, "US", "")); assert.deepEqual(deliverableCountries(only).map((c) => c.code).sort(), ["AU", "NZ"]);
  const except = area({ mode: "EXCLUDE", countries: ["US"] }); assert(!serviceable(except, "US", "")); assert(serviceable(except, "GB", "")); ok("chosen countries only, and everywhere except");
  const uk = area({ mode: "POSTAL", postalCountry: "GB", postalCodes: parsePostalCodes("sw1a 1aa, M1\nEC-1") });
  assert.deepEqual(uk.postalCodes, ["SW1A1AA", "M1", "EC1"]); assert(serviceable(uk, "GB", "SW1A 1AA")); assert(serviceable(uk, "GB", "m1 2ab")); assert(!serviceable(uk, "GB", "B1 1AA")); assert(!serviceable(uk, "US", "M1")); ok("postal areas, including codes with spaces");
  assert.match(areaSummary(only), /Australia, New Zealand/); ok("summary names the countries");

  console.log("Store clock");
  process.env.NEXT_PUBLIC_STORE_TIMEZONE = "Australia/Sydney";
  const t = await import("../../src/lib/time");
  assert.equal(t.STORE_TZ_LABEL, "Sydney time");
  assert.equal(t.fromStoreTime("2026-01-15").toISOString(), "2026-01-14T13:00:00.000Z"); assert.equal(t.fromStoreTime("2026-07-15").toISOString(), "2026-07-14T14:00:00.000Z"); ok("summer and winter time handled");
  for (const v of ["2026-04-05T12:00", "2026-10-04T12:00", "2026-12-31T23:59"]) assert.equal(t.toStoreInput(t.fromStoreTime(v)), v); ok("times survive saving and reopening, also on clock-change days");
  assert(Number.isNaN(t.fromStoreTime("2026-02-31").getTime()) && Number.isNaN(t.fromStoreTime("x").getTime()));
  assert.equal(t.storeDay("2026-12-31T14:00:00Z"), "2027-01-01"); assert.equal(t.addDays("2026-12-31", 1), "2027-01-01"); ok("impossible dates refused; day rolls over at the store's midnight");
}
main().then(() => console.log(`\nALL ${n} CHECKS PASSED`)).catch((e) => { console.error("\nFAILED:", e); process.exitCode = 1; });
