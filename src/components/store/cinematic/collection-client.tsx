"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useSectionMotion } from "./motion";

export const QUOTE_EVENT = "canup:quote-product";

/** Card reveals and image parallax for the product grid (the cards themselves stay server-rendered). */
export function CollectionMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useSectionMotion(root, ({ motion, desktop }, el) => {
    if (!motion) return;
    const q = gsap.utils.selector(el);
    gsap.utils.toArray<HTMLElement>(q("[data-card]")).forEach((card, i) => {
      // Phones/tablets: the card itself is animated by the shared "slide" effect (scroll-text.tsx).
      if (desktop) gsap.fromTo(card, { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, delay: (i % 4) * 0.08, ease: "power3.out", scrollTrigger: { trigger: card, start: "top 92%" } });
      const img = card.querySelector("[data-parallax]");
      if (desktop && img) gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: true } });
    });
  });
  return <div ref={root}>{children}</div>;
}

/** Jumps to the bulk-order form with this product preselected. */
export function QuoteLink({ productId, className, children }: { productId: string; className?: string; children: ReactNode }) {
  return (
    <a href="#bulk-order" className={className} onClick={() => window.dispatchEvent(new CustomEvent(QUOTE_EVENT, { detail: productId }))}>
      {children}
    </a>
  );
}
