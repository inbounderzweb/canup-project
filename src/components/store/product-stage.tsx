import type { ReactNode } from "react";
import { LogoMark } from "./logo";

/** The faint Canup mark behind a product cut-out. Put it inside any element with the product-stage utility. */
export function StageMark({ mark = "h-[62%]!" }: { mark?: string }) {
  return <LogoMark decorative className={`product-stage-mark pointer-events-none absolute top-[42%] left-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 ${mark}`} />;
}

/**
 * The backdrop behind a product cut-out: studio light, floor shadow (the product-stage utility in globals.css) and the
 * Canup mark, faint, behind the product. Product photos are transparent PNGs, so the mark shows around them.
 * Children go on top; give the image object-contain so the whole product stays in view.
 * Used by the shop cards, the product page and the homepage collection.
 */
export function ProductStage({ className = "", mark, children }: { className?: string; mark?: string; children: ReactNode }) {
  return (
    <div className={`product-stage overflow-hidden ${className}`}>
      <StageMark mark={mark} />
      {children}
    </div>
  );
}
