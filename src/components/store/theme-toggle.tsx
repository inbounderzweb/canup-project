"use client";

import { useId, useSyncExternalStore, type MouseEvent } from "react";

/**
 * Dark / light switch for the cinematic homepage. The theme lives on <html data-theme>, set before the first paint by
 * the inline script in src/app/layout.tsx and remembered in localStorage; globals.css re-maps the homepage palette
 * from it. Every switch on the page reads the attribute, so two instances (mobile and desktop) never disagree.
 *
 * The new theme opens as a circle growing from the switch (View Transitions); browsers without them, and visitors
 * who prefer reduced motion, get a short colour ease instead.
 */
export type Theme = "dark" | "light";
const KEY = "canup-theme";

const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
export const useTheme = () => useSyncExternalStore(subscribe, read, () => "dark" as Theme);

function apply(next: Theme) {
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(KEY, next); } catch {}
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const id = useId();
  const next: Theme = theme === "light" ? "dark" : "light";

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduced) {
      root.classList.add("theme-easing");
      apply(next);
      window.setTimeout(() => root.classList.remove("theme-easing"), 520);
      return;
    }
    // Grow from the switch's centre (keyboard presses have no pointer position) to the farthest corner.
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 760, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => {});
  };

  return (
    <button type="button" onClick={toggle} className={`theme-toggle ${className}`} data-mode={theme}
      aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {/* Moon (dark) and sun (light) are one drawing: a bite slides off the disc and the rays turn out. */}
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] overflow-visible" aria-hidden="true">
        <mask id={`${id}-bite`}>
          <rect x="-6" y="-6" width="36" height="36" fill="#fff" />
          <circle className="tt-bite" cx="17.5" cy="6.5" r="6.5" fill="#000" />
        </mask>
        <circle className="tt-disc" cx="12" cy="12" r="8" fill="currentColor" mask={`url(#${id}-bite)`} />
        <g className="tt-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="12" y1="1.6" x2="12" y2="3.6" transform={`rotate(${i * 45} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  );
}
