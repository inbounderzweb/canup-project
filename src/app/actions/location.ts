"use server";

import { z } from "zod";
import { isCountry } from "@/lib/countries";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";

export type GeoInfo = { ok: true; country: string; postalCode: string; city: string; state: string; line1: string; area: string } | { ok: false; error: string };

/** Coordinates -> address (OpenStreetMap Nominatim), anywhere in the world. Called only after the customer taps "Use my current location"; nothing is stored. */
export async function reverseGeocode(lat: number, lng: number): Promise<GeoInfo> {
  const p = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).safeParse({ lat, lng });
  if (!p.success) return { ok: false, error: "We couldn't read your location. Please fill the address manually." };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`geo:${ip}`, 10, 600))) return { ok: false, error: "Too many attempts. Please fill the address manually." };
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${p.data.lat}&lon=${p.data.lng}`, {
      headers: { "User-Agent": "canup-storefront/1.0", "Accept-Language": "en" }, signal: AbortSignal.timeout(7000), cache: "no-store",
    });
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    const country = (a.country_code ?? "").toUpperCase();
    if (!isCountry(country)) return { ok: false, error: "We couldn't read an address for this spot. Please fill it manually." };
    const line1 = [a.house_number, a.road ?? a.pedestrian ?? a.neighbourhood].filter(Boolean).join(" ");
    return { ok: true, country, postalCode: a.postcode ?? "", state: a.state ?? a.province ?? a.region ?? "", city: a.city ?? a.town ?? a.municipality ?? a.city_district ?? a.county ?? a.village ?? "", line1, area: a.suburb ?? a.neighbourhood ?? a.quarter ?? "" };
  } catch { return { ok: false, error: "Location lookup is unavailable right now. Please fill the address manually." }; }
}
