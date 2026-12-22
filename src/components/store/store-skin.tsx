"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Marks every storefront page except the cinematic homepage with .store-skin, so the dark theme in globals.css
 * re-maps the standard storefront palette there. The homepage keeps its own palette (.cine / .cine-chrome).
 * Both read the same <html data-theme> switch, so one choice covers the whole store.
 */
export function StoreSkin({ children }: { children: ReactNode }) {
  return <div className={usePathname() === "/" ? undefined : "store-skin"}>{children}</div>;
}
