"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
  // Phones show and hide the address bar while scrolling, which resizes the viewport. Re-measuring every pin on
  // each of those resizes makes pinned sections jump; only real size changes (rotation, window resize) refresh.
  ScrollTrigger.config({ ignoreMobileResize: true });
  // Always measure from the top of the page down, whatever order the sections were (re)created in: each pin adds
  // height that everything below it has to count.
  ScrollTrigger.addEventListener("refreshInit", () => { ScrollTrigger.sort(); });
}

export { gsap, ScrollTrigger };

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Breakpoint conditions shared by every section timeline (gsap.matchMedia reverts them when they stop matching). */
export const MQ = {
  desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
  tablet: "(min-width: 768px) and (max-width: 1023.98px) and (prefers-reduced-motion: no-preference)",
  mobile: "(max-width: 767.98px) and (prefers-reduced-motion: no-preference)",
  motion: "(prefers-reduced-motion: no-preference)",
  reduced: "(prefers-reduced-motion: reduce)",
} as const;
export type MQState = Record<keyof typeof MQ, boolean>;

let refreshTimer = 0;
/** One full re-measure once every section has been set up: at a breakpoint change they are rebuilt one after another, so early ones measure an unfinished page. */
function refreshSoon() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
}

/**
 * Runs one section's GSAP setup inside a gsap.matchMedia scoped to `scope`, so each section owns a separate
 * timeline and everything it created is reverted on unmount or when the breakpoint changes.
 */
export function useSectionMotion(scope: RefObject<HTMLElement | null>, setup: (state: MQState, root: HTMLElement) => void | (() => void)) {
  useIsoLayoutEffect(() => {
    const root = scope.current;
    if (!root) return;
    const mm = gsap.matchMedia(root);
    mm.add(MQ, (ctx) => { refreshSoon(); return setup(ctx.conditions as MQState, root); });
    return () => mm.revert();
    // setup is captured once per mount: sections pass inline functions.
  }, [scope]);
}
