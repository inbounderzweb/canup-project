"use client";

import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "../icons";

/** Native scroll-snap row with prev/next buttons. Children are server-rendered; this only scrolls. */
export function ScrollRow({ title, eyebrow, action, children }: { title: string; eyebrow?: string; action?: ReactNode; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const scroll = (d: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: d * el.clientWidth * 0.9, behavior: "smooth" });
  };
  const arrow = "grid h-11 w-11 place-items-center rounded-full bg-navy text-white transition-colors hover:bg-accent hover:text-white";
  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 className="mt-1.5 font-heading text-[30px] leading-none font-bold text-heading md:text-[40px]">{title}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {action}
          <div className="hidden gap-2.5 md:flex">
            <button type="button" onClick={() => scroll(-1)} className={arrow} aria-label={`Scroll ${title} back`}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => scroll(1)} className={arrow} aria-label={`Scroll ${title} forward`}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      </div>
      <ul ref={track} className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:scroll-px-0 md:gap-6 md:px-0">
        {children}
      </ul>
    </div>
  );
}
