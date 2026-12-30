import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { Setting } from "@/server/models";
import { AREA_MODES, DEFAULT_AREA, parsePostalCodes, validCountries, type DeliveryArea } from "@/lib/delivery-area";

export const AREA_KEY = "delivery.area";
const stored = z.object({ mode: z.enum(AREA_MODES), countries: z.array(z.string()).default([]), postalCountry: z.string().default(""), postalCodes: z.array(z.string()).default([]), message: z.string().default("") });

/** The saved delivery area; a missing or unreadable setting means worldwide. */
export async function getDeliveryArea(): Promise<DeliveryArea> {
  await db();
  const row = (await Setting.findById(AREA_KEY).lean()) as unknown as { value?: unknown } | null;
  const p = stored.safeParse(row?.value);
  return p.success ? { ...p.data, countries: validCountries(p.data.countries), postalCodes: parsePostalCodes(p.data.postalCodes.join(",")) } : DEFAULT_AREA;
}
