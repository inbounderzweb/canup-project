"use client";

import { Fragment, useRef, type ReactNode } from "react";
import { SplitText } from "gsap/SplitText";
import { gsap, ScrollTrigger, useSectionMotion, type MQState } from "./motion";

if (typeof window !== "undefined") gsap.registerPlugin(SplitText);

/**
 * Seconds each scrubbed effect trails the scroll position. Kept short and close together so
 * everything on screen moves as one shot (the smoothness comes from Lenis). Phones track the
 * finger almost directly, since a long trail under touch scrolling reads as lag rather than smoothness.
 */
const LAG = { desktop: { text: 0.7, drift: 0.8, band: 0.7 }, mobile: { text: 0.35, drift: 0.4, band: 0.3 } };

/*
 * Page-wide scroll typography for the cinematic homepage. Sections opt in with data-fx (space-separated):
 *   scatter  heading letters fly in from all over the screen, assemble, drift sideways, and scatter again on the way out
 *   words    paragraph words light up one after another as it scrolls through
 *   eyebrow  small label slides in from the side
 *   slide    (phones/tablets) list items arrive one by one from alternating sides; data-from="left|right" fixes the side
 *   media    (phones/tablets) an image/video frame opens from a smaller window while its picture settles from a zoom
 * Every .cine-display heading also leans with scroll speed, and <TextBand> rows sweep across the screen.
 * Pinned sections (hero, engineering, process) keep their own timelines; this layer is mounted around the page,
 * so its effects run after theirs and its ScrollTriggers are measured with their pin spacing in place.
 */
function setup({ motion, mobile, desktop }: MQState, root: HTMLElement) {
  if (!motion) return;
  const q = gsap.utils.selector(root);
  const vw = (n: number) => () => (window.innerWidth * n) / 100;
  const rand = gsap.utils.random;
  const lag = mobile ? LAG.mobile : LAG.desktop;
  // Phones: whole words on short, gentle paths (far fewer moving pieces than letters, no big spins or scales).
  const spread = mobile ? { x: 28, y: 12, r: 12, s: [0.8, 1.2] } : { x: 24, y: 22, r: 24, s: [0.7, 1.4] };

  // Scatter headings
  q("[data-fx~='scatter']").forEach((el, i) => {
    const pinnedContainer = el.closest<HTMLElement>("[data-pin]") ?? undefined;
    // A heading inside a pinned section stays whole while it is pinned, and leaves only once that is over.
    // The pin is looked up on every measure: after a breakpoint change it may not exist yet when this runs.
    const held = desktop && !!pinnedContainer;
    const releasedAt = () => ScrollTrigger.getAll().find((t) => t.pin === pinnedContainer)?.end ?? ScrollTrigger.maxScroll(window);
    const split = SplitText.create(el, { type: mobile ? "words" : "words,chars", tag: "span", wordsClass: "fx-word", charsClass: "fx-char" });
    const pieces = mobile ? split.words : split.chars;
    const dir = i % 2 ? -1 : 1;

    gsap.fromTo(pieces,
      {
        x: () => (rand(-spread.x, spread.x) * window.innerWidth) / 100,
        y: () => (rand(-spread.y, spread.y) * window.innerHeight) / 100,
        rotation: () => rand(-spread.r, spread.r),
        scale: () => rand(spread.s[0], spread.s[1]),
        autoAlpha: 0,
      },
      {
        x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1, ease: mobile ? "power2.out" : "power3.out", force3D: true,
        stagger: mobile ? { amount: 0.2 } : { amount: 0.35, from: "random" },
        scrollTrigger: { trigger: el, start: mobile ? "top 95%" : "top bottom", end: mobile ? "top 65%" : "top 50%", scrub: lag.text, invalidateOnRefresh: true },
      });

    // Leaving: letters blow apart upward and out to the sides.
    gsap.to(pieces, {
      x: () => (rand(-spread.x, spread.x) * window.innerWidth) / 200,
      y: () => -rand(10, spread.y) * window.innerHeight / 100,
      rotation: () => rand(-spread.r, spread.r) / 2,
      autoAlpha: 0, ease: "power2.in", immediateRender: false, force3D: true,
      stagger: mobile ? { amount: 0.15 } : { amount: 0.25, from: "random" },
      scrollTrigger: held
        ? { trigger: el, start: releasedAt, end: () => releasedAt() + window.innerHeight * 0.3, scrub: lag.text, invalidateOnRefresh: true }
        : { trigger: el, start: mobile ? "bottom 14%" : "bottom 18%", end: "bottom top", scrub: lag.text, pinnedContainer, invalidateOnRefresh: true },
    });

    // The whole line glides across while it is on screen, alternating direction from heading to heading.
    const drift = mobile ? 2 : 3;
    gsap.fromTo(el, { x: () => vw(drift)() * dir }, {
      x: () => -vw(drift)() * dir, ease: "none", force3D: true,
      scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: lag.drift, pinnedContainer, invalidateOnRefresh: true },
    });
  });

  // Word-by-word paragraphs
  q("[data-fx~='words']").forEach((el) => {
    const split = SplitText.create(el, { type: "words", tag: "span", wordsClass: "fx-word" });
    const held = desktop ? el.closest("[data-pin]") : null; // inside a pinned section: finish before it pins, or the last words stay dim
    // Fade and lift only: both stay on the compositor (a blur would repaint every word on every frame).
    gsap.fromTo(split.words, mobile ? { opacity: 0.15, y: 8 } : { opacity: 0.12, y: 12 }, {
      opacity: 1, y: 0, ease: "none", stagger: 0.1, force3D: true,
      scrollTrigger: held
        ? { trigger: held, start: "top 50%", end: "top 5%", scrub: lag.text }
        : { trigger: el, start: "top 90%", end: mobile ? "bottom 75%" : "bottom 60%", scrub: lag.text },
    });
  });

  // Eyebrows
  q("[data-fx~='eyebrow']").forEach((el, i) => {
    gsap.fromTo(el, { x: () => vw(i % 2 ? 12 : -12)(), autoAlpha: 0 }, {
      x: 0, autoAlpha: 1, ease: "power2.out", force3D: true,
      scrollTrigger: { trigger: el, start: "top bottom", end: mobile ? "top 80%" : "top 70%", scrub: lag.text, invalidateOnRefresh: true },
    });
  });

  // Phone/tablet lists: each item tied to its own scroll position, so a list builds up one item at a time.
  if (!desktop) {
    q("[data-fx~='slide']").forEach((el, i) => {
      const side = el.dataset.from === "right" ? 1 : el.dataset.from === "left" ? -1 : i % 2 ? 1 : -1;
      gsap.fromTo(el, { x: () => side * window.innerWidth * 0.32, rotation: side * 2.5, autoAlpha: 0 }, {
        x: 0, rotation: 0, autoAlpha: 1, ease: "power2.out", force3D: true,
        scrollTrigger: { trigger: el, start: "top 98%", end: "top 68%", scrub: lag.text, invalidateOnRefresh: true },
      });
    });
    q("[data-fx~='media']").forEach((el) => {
      gsap.fromTo(el, { clipPath: "inset(14% 10% 14% 10%)" }, {
        clipPath: "inset(0% 0% 0% 0%)", ease: "none",
        scrollTrigger: { trigger: el, start: "top 95%", end: "top 45%", scrub: lag.text },
      });
      const pic = el.firstElementChild;
      if (pic) gsap.fromTo(pic, { scale: 1.25 }, { scale: 1, ease: "none", force3D: true, scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: lag.text } });
    });
  }

  // Text bands: each row runs across the full width, rows in opposite directions. Desktop ties them to the scroll;
  // phones and tablets run them continuously in CSS (band-run), so every word passes even when nobody is scrolling.
  if (desktop) q("[data-band]").forEach((band) => {
    gsap.utils.toArray<HTMLElement>(band.querySelectorAll("[data-band-row]")).forEach((row, r) => {
      const from = r % 2 ? -45 : 0;
      gsap.fromTo(row, { xPercent: from }, {
        xPercent: from === 0 ? -45 : 0, ease: "none",
        scrollTrigger: { trigger: band, start: "top bottom", end: "bottom top", scrub: lag.band },
      });
    });
  });

  // Display type leans with scroll speed, then settles (desktop: on phones it would restyle every heading on
  // every touch-scroll frame, and the flick of a finger makes it twitch rather than lean).
  const display = mobile ? [] : q(".cine-display");
  if (display.length) {
    const skew = gsap.quickSetter(display, "skewY", "deg");
    const clamp = gsap.utils.clamp(-2, 2);
    const proxy = { s: 0 };
    ScrollTrigger.create({
      onUpdate: (self) => {
        const s = clamp(self.getVelocity() / -900);
        if (Math.abs(s) > Math.abs(proxy.s)) {
          proxy.s = s;
          gsap.to(proxy, { s: 0, duration: 1.2, ease: "power3", overwrite: true, onUpdate: () => skew(proxy.s) });
        }
      },
    });
    return () => gsap.set(display, { skewY: 0 });
  }
}

/** The homepage root (.cine), carrying the page-wide scroll typography. Children stay Server Components. */
export function TextMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useSectionMotion(root, setup);
  return <div ref={root} className="cine">{children}</div>;
}

/** Two oversized rows of words that sweep across the screen in opposite directions as the page scrolls. "red" is Ruby Red with the brand pattern. */
export function TextBand({ rows, tone = "dark" }: { rows: [string[], string[]]; tone?: "dark" | "red" }) {
  const red = tone === "red";
  return (
    <div data-band aria-hidden="true" className={`overflow-clip py-10 select-none md:py-16 ${red ? "brand-pattern brand-pattern-white bg-gold [--pattern-opacity:0.28]" : "relative border-y border-white/5 bg-coal-900"}`}>
      {rows.map((words, r) => (
        <div key={r} data-band-row className={`band-run ${r ? "band-run-back" : ""} cine-display flex w-max text-[clamp(2.25rem,8.5vw,8rem)] motion-reduce:w-full motion-reduce:flex-wrap whitespace-nowrap will-change-transform ${r ? red ? "mt-2 text-navy" : "mt-2 text-gold" : "text-white"}`}>
          {Array.from({ length: 3 }, (_, k) => (
            <Fragment key={k}>
              {words.map((w) => (
                <span key={`${k}-${w}`} className={`flex shrink-0 items-center ${k ? "motion-reduce:hidden" : ""}`}>
                  {w}
                  <span className={`mx-[0.35em] inline-block h-[0.18em] w-[0.18em] rotate-45 ${red ? "bg-snow" : "bg-gold"}`} />
                </span>
              ))}
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
