"use client";

import { useEffect, useState } from "react";
import { BrandLoader } from "./brand-loader";

const NAVIGATION_EVENT = "canup:navigate"; // sent by src/instrumentation-client.ts; detail = the address being left
const BAR_AFTER_MS = 150; // pages that open at once (most are preloaded) show nothing at all
const OVERLAY_AFTER_MS = 500; // only a page that is really loading covers the screen
const CHECK_EVERY_MS = 100;
const GIVE_UP_MS = 10_000; // a navigation that was abandoned never keeps the screen covered

/** The page's address without its #anchor. Next.js changes it at the moment the new page is on screen. */
const here = () => window.location.pathname + window.location.search;

/**
 * Feedback while the next page is loading.
 *
 * "Loading" means one thing only: a navigation has started and the address is still the one being left. That is read
 * from the browser, not pieced together from start and finish events: a preloaded page can finish before its start is
 * even announced, and a loader waiting for a finish it already missed would never go away.
 */
export function NavigationLoader() {
  const [stage, setStage] = useState<"idle" | "bar" | "overlay" | "dismissed">("idle");

  useEffect(() => {
    let timer: number | undefined;
    const stop = () => { window.clearInterval(timer); timer = undefined; setStage("idle"); };
    const start = (e: Event) => {
      stop();
      const from = (e as CustomEvent<string>).detail;
      if (here() !== from) return; // already there
      const began = performance.now();
      timer = window.setInterval(() => {
        const waited = performance.now() - began;
        if (here() !== from || waited > GIVE_UP_MS) stop();
        else if (waited >= OVERLAY_AFTER_MS) setStage((s) => (s === "dismissed" ? s : "overlay"));
        else if (waited >= BAR_AFTER_MS) setStage("bar");
      }, CHECK_EVERY_MS);
    };
    window.addEventListener(NAVIGATION_EVENT, start);
    window.addEventListener("pageshow", stop); // restored from the browser's back/forward cache mid-load
    return () => { window.clearInterval(timer); window.removeEventListener(NAVIGATION_EVENT, start); window.removeEventListener("pageshow", stop); };
  }, []);

  if (stage === "idle") return null;
  return (
    <>
      <div aria-hidden="true" className="nav-bar fixed inset-x-0 top-0 z-[500] h-[3px] bg-[#f63119]" />
      {stage === "overlay" && (
        <div onClick={() => setStage("dismissed")} className="nav-overlay fixed inset-0 z-[499] grid place-items-center bg-black/35 backdrop-blur-[2px]">
          <BrandLoader className="rounded-2xl bg-[#1b1b1b] px-10 py-8 text-white shadow-2xl" />
        </div>
      )}
    </>
  );
}
