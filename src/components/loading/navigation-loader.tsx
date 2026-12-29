"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandLoader } from "./brand-loader";

const NAVIGATION_EVENT = "canup:navigate"; // sent by src/instrumentation-client.ts
const OVERLAY_AFTER_MS = 250; // quick page changes only show the top bar, so nothing flashes
const GIVE_UP_MS = 15_000; // never leave the screen covered if a navigation is abandoned

/** Calls onChange once the new page's address is in place. In its own Suspense boundary so pages stay static. */
function Arrived({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => onChange(), [pathname, search, onChange]);
  return null;
}

/** Feedback for every page change (links, buttons that navigate, back and forward). */
export function NavigationLoader() {
  const [busy, setBusy] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const done = useCallback(() => { setBusy(false); setOverlay(false); }, []);

  useEffect(() => {
    const start = () => setBusy(true);
    window.addEventListener(NAVIGATION_EVENT, start);
    return () => window.removeEventListener(NAVIGATION_EVENT, start);
  }, []);

  useEffect(() => {
    if (!busy) return;
    const show = window.setTimeout(() => setOverlay(true), OVERLAY_AFTER_MS);
    const stop = window.setTimeout(done, GIVE_UP_MS);
    return () => { window.clearTimeout(show); window.clearTimeout(stop); };
  }, [busy, done]);

  return (
    <>
      <Suspense fallback={null}><Arrived onChange={done} /></Suspense>
      {busy && <div aria-hidden="true" className="nav-bar fixed inset-x-0 top-0 z-[500] h-[3px] bg-[#f63119]" />}
      {overlay && (
        <div onClick={done} className="nav-overlay fixed inset-0 z-[499] grid place-items-center bg-black/35 backdrop-blur-[2px]">
          <BrandLoader className="rounded-2xl bg-[#1b1b1b] px-10 py-8 text-white shadow-2xl" />
        </div>
      )}
    </>
  );
}
