"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Picks between two server-rendered slots by route: the cinematic homepage gets its own dark chrome,
 * every other storefront page keeps the standard one. Both slots stay Server Components.
 */
export function HomeSwitch({ home = null, children }: { home?: ReactNode; children: ReactNode }) {
  return usePathname() === "/" ? home : children;
}
