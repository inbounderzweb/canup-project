"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CheckIcon, ChevronLeft, ChevronRight } from "../icons";

export type HeroSlide = {
  eyebrow: string;
  line1: string;
  line2: string;
  copy: string;
  cta: { label: string; href: string };
  secondary: { label: string; href: string };
  note: string;
  /** Pre-built by getImageProps on the server. */
  image: { desktop: string; mobile: string; src: string; alt: string; width: number; height: number; mobilePosition: string };
};

const DELAY = 6000;

/** Fading hero slider (no carousel library). Slide 1 is the LCP image; the others mount after hydration. */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = slides.length;
  const go = useCallback((d: number) => setIndex((i) => (i + d + n) % n), [n]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (paused || n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go(1), DELAY);
    return () => clearTimeout(t);
  }, [index, paused, go, n]);

  return (
    <section
      aria-roledescription="carousel" aria-label="Featured collections"
      className="tv-hero relative overflow-hidden bg-surface"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="relative h-[calc(100svh-104px)] max-h-[720px] min-h-[540px] lg:h-[640px] lg:min-h-0">
        {slides.map((s, i) => {
          const active = i === index;
          return (
            <div key={s.line1} className={`absolute inset-0 transition-opacity duration-700 ${active ? "z-10 opacity-100" : "z-0 opacity-0"}`}
              aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} aria-hidden={!active} inert={!active}>
              {(i === 0 || ready) && (
                <picture>
                  <source media="(min-width: 768px)" srcSet={s.image.desktop} sizes="100vw" />
                  <source srcSet={s.image.mobile} sizes="100vw" />
                  <img src={s.image.src} alt={s.image.alt} width={s.image.width} height={s.image.height}
                    fetchPriority={i === 0 ? "high" : "low"} loading={i === 0 ? "eager" : "lazy"} decoding={i === 0 ? "sync" : "async"}
                    className="absolute inset-0 h-full w-full object-cover object-(--pos) md:object-center"
                    style={{ "--pos": s.image.mobilePosition } as React.CSSProperties} />
                </picture>
              )}
              {/* Readability wash: from the top on phones (text sits above the subject), from the left on desktop. */}
              <div className="absolute inset-0 bg-linear-to-b from-white/85 via-white/40 to-transparent md:bg-linear-to-r md:from-white/80 md:via-white/30 md:to-transparent" />
              <div className="container-page relative flex h-full flex-col pt-10 pb-16 md:justify-center md:py-0 lg:pl-24 xl:pl-28">
                <div className="max-w-[620px]">
                  <p className="flex items-center gap-3 text-[12px] font-bold tracking-[0.2em] text-navy uppercase md:text-[13px]">
                    <span className="h-0.5 w-8 bg-accent" />{s.eyebrow}
                  </p>
                  <h2 className="mt-4 font-heading text-[clamp(44px,11vw,112px)] leading-[0.9] font-extrabold tracking-[-0.02em] uppercase md:mt-6">
                    <span className="block text-heading">{s.line1}</span>
                    <span className="block text-accent">{s.line2}</span>
                  </h2>
                  <p className="mt-4 max-w-[460px] text-[15px] leading-7 text-body md:mt-6 md:text-[17px]">{s.copy}</p>
                  <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 md:mt-9">
                    <Link href={s.cta.href} className="btn btn-accent">{s.cta.label}<ArrowUpRight className="h-4 w-4" /></Link>
                    <Link href={s.secondary.href} className="link-underline text-[14px] uppercase">{s.secondary.label}<ArrowRight className="h-4 w-4" /></Link>
                  </div>
                  <p className="mt-8 hidden items-center gap-2.5 text-[13px] font-semibold text-ink md:flex">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-white"><CheckIcon className="h-3.5 w-3.5" strokeWidth={3} /></span>{s.note}
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {n > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous slide"
              className="absolute top-1/2 left-4 z-20 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-navy text-white transition-colors hover:bg-accent hover:text-white lg:grid xl:left-6">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next slide"
              className="absolute top-1/2 right-4 z-20 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-accent text-white transition-colors hover:bg-navy hover:text-white lg:grid xl:right-6">
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute inset-x-0 bottom-6 z-20 flex justify-center gap-3">
              {slides.map((s, i) => (
                <button key={s.line1} type="button" onClick={() => setIndex(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === index}
                  className="grid h-6 w-6 place-items-center">
                  <span className={`block h-2.5 w-2.5 rounded-full border transition-colors ${i === index ? "border-accent bg-accent" : "border-navy bg-transparent"}`} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
