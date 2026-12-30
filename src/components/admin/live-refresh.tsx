"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { fmtDate } from "@/lib/format";

const EVERY_MS = 20_000;

/** Re-reads the current page's data every 20 seconds while the tab is visible. `at` is when the server built the data shown. */
export function LiveRefresh({ at }: { at: string }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (!document.hidden) router.refresh(); };
    const timer = window.setInterval(tick, EVERY_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [router]);
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-a-border bg-a-surface px-3 py-1 text-xs text-a-muted">
      <span aria-hidden className="h-2 w-2 rounded-full bg-a-ok motion-safe:animate-pulse" />Live · updated {fmtDate(at, true)}
    </span>
  );
}
