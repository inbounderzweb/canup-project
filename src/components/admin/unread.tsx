"use client";

import { useEffect, useState } from "react";
import { markSeen } from "@/app/actions/admin/seen";

const EVENT = "admin:unread";
const EVERY_MS = 30_000;

/** New-item counts by nav href: on load, on every page change, when the tab is shown again and every 30 seconds. */
export function useUnread(pathname: string): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/admin/unread", { cache: "no-store" });
        if (res.ok && live) setCounts(await res.json());
      } catch { /* offline: keep the last counts */ }
    };
    void load();
    const timer = window.setInterval(load, EVERY_MS);
    window.addEventListener(EVENT, load);
    document.addEventListener("visibilitychange", load);
    return () => { live = false; window.clearInterval(timer); window.removeEventListener(EVENT, load); document.removeEventListener("visibilitychange", load); };
  }, [pathname]);
  return counts;
}

/** Put on a detail page: opening it marks the item seen and refreshes the badges at once. */
export function MarkSeen({ kind, id }: { kind: "order" | "enquiry"; id: string }) {
  useEffect(() => {
    markSeen(kind, id).then(() => window.dispatchEvent(new Event(EVENT))).catch(() => {});
  }, [kind, id]);
  return null;
}

export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-a-brand px-1.5 text-[11px] leading-none font-bold text-white ${className}`}>
      {n > 99 ? "99+" : n}<span className="sr-only"> new</span>
    </span>
  );
}
