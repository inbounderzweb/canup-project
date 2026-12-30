"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { gsap, useSectionMotion } from "./motion";

// Only formats seen in the manufacturer's sample photo or demonstration footage.
// Each card keeps its photo's own aspect ratio and is capped near the photo's pixel width, so nothing is cropped
// or blown up past its source. (The two smallest crops were dropped; the sample range shows those sizes anyway.)
// Swap in higher-resolution originals at the same paths and raise the caps.
const ITEMS = [
  { src: "/images/packaging/sample-lineup.jpg", w: 1080, h: 810, title: "The sample range", note: "Bowls, cups and cans in several sizes", cls: "aspect-[4/3] w-[78vw] sm:w-[60vw] lg:w-[min(44vw,620px,58svh)]", offset: 0 },
  { src: "/images/packaging/printed-paper-bowls.jpg", w: 500, h: 290, title: "Printed paper bowls", note: "Full-colour printed sidewalls", cls: "aspect-[50/29] w-[78vw] sm:w-[46vw] lg:w-[min(30vw,440px,48svh)]", offset: 1 },
  { src: "/images/packaging/gold-containers.jpg", w: 380, h: 215, title: "Gold-coloured packaging", note: "Gold cups and gold-lined bowls", cls: "aspect-[76/43] w-[78vw] sm:w-[40vw] lg:w-[min(340px,38svh)]", offset: -1 },
  { src: "/images/packaging/transparent-container.jpg", w: 500, h: 500, title: "Transparent containers", note: "Clear containers, contents on show", cls: "aspect-square w-[72vw] sm:w-[38vw] lg:w-[min(24vw,340px,38svh)]", offset: 0 },
  { src: "/images/packaging/sealed-paper-bowl.jpg", w: 576, h: 1024, title: "Sealed paper bowl", note: "Metal easy-open lid, from the demonstration", cls: "aspect-[3/4] w-[68vw] sm:w-[36vw] lg:w-[min(24vw,340px,32svh)]", offset: 1 },
] as const;

export function Packaging() {
  const root = useRef<HTMLElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  // Which card is centred in the swipe row (phones and tablets; the desktop row never scrolls natively).
  const onSwipe = () => {
    const el = row.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const gaps = Array.from(el.children, (c) => Math.abs((c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2 - mid));
    setActive(el.scrollLeft < 2 ? 0 : atEnd ? gaps.length - 1 : gaps.indexOf(Math.min(...gaps)));
  };
  const goTo = (i: number) => {
    const el = row.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: "smooth" });
  };

  useSectionMotion(root, ({ desktop, tablet, mobile }, el) => {
    const q = gsap.utils.selector(el);
    const track = q("[data-track]")[0] as HTMLElement;
    const cards = q("[data-card]");
    gsap.set(cards, { clearProps: "transform,opacity,visibility" }); // drop what another breakpoint's timeline left (hidden, tilted cards)

    if (desktop) {
      const distance = () => track.scrollWidth - window.innerWidth;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: q("[data-pin]")[0], start: "top top", end: () => `+=${distance() * 1.8}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
      });
      tl.to(track, { x: () => -distance(), ease: "none" }, 0)
        .fromTo(q("[data-bgword]"), { xPercent: 0 }, { xPercent: 28, ease: "none" }, 0);
      // Cards drift on their own: odd ones from below, even from above, and each swells slightly as it crosses centre.
      cards.forEach((card, i) => {
        const img = card.querySelector("[data-img]");
        gsap.fromTo(card, { y: i % 2 ? 90 : -60 }, { y: i % 2 ? -40 : 40, ease: "none", scrollTrigger: { trigger: card, containerAnimation: tl, start: "left right", end: "right left", scrub: true } });
        gsap.fromTo(img, { scale: 1.06, xPercent: -2 }, { scale: 1.02, xPercent: 2, ease: "none", scrollTrigger: { trigger: card, containerAnimation: tl, start: "left right", end: "right left", scrub: true } });
        gsap.timeline({ scrollTrigger: { trigger: card, containerAnimation: tl, start: "left 70%", end: "right 30%", scrub: true } })
          .to(card, { scale: 1.03, zIndex: 2, ease: "sine.inOut" }).to(card, { scale: 1, zIndex: 1, ease: "sine.inOut" });
      });
      return;
    }

    if (tablet || mobile) {
      // Phones and tablets: the row is swiped by hand, so visitors set the pace and can go back. It only fades in here;
      // nothing moves it, and no vertical offsets, which a scroll container would clip.
      gsap.fromTo(cards, { scale: 0.92, autoAlpha: 0 }, {
        scale: 1, autoAlpha: 1, stagger: 0.1, ease: "power2.out", force3D: true,
        scrollTrigger: { trigger: track, start: "top 95%", end: "top 60%", scrub: 0.4 },
      });
    }
  });

  return (
    <section ref={root} id="packaging" aria-labelledby="packaging-title" className="relative overflow-clip bg-coal-900">
      <div data-pin className="relative flex flex-col justify-center py-20 md:py-28 lg:h-[100svh] lg:pt-[88px] lg:pb-0">
        <p aria-hidden="true" className="cine-display pointer-events-none absolute top-1/2 -left-[10vw] -translate-y-1/2 text-[28vw] whitespace-nowrap text-white/[0.035] select-none">
          <span data-bgword className="inline-block">Packaging · Possibilities</span>
        </p>
        <div className="container-page relative">
          <p data-fx="eyebrow" className="cine-eyebrow">05 — Packaging possibilities</p>
          <h2 id="packaging-title" data-fx="scatter" className="cine-display mt-4 text-[clamp(2rem,4.6vw,4.5rem)] text-white lg:text-[min(4.6vw,4.5rem,8svh)]">
            <span className="block">One machine.</span>
            <span className="block text-gold-soft lg:pl-[12vw]">Multiple packaging possibilities.</span>
          </h2>
        </div>

        {/* data-lenis-prevent-horizontal: sideways swipes stay native, vertical ones still get the page's smooth scroll */}
        <ul ref={row} data-track data-lenis-prevent-horizontal onScroll={onSwipe} className="no-scrollbar relative mt-12 flex snap-x snap-mandatory items-center gap-5 overflow-x-auto overflow-y-clip px-4 pb-4 md:gap-8 md:px-6 lg:mt-6 lg:pb-0 lg:snap-none lg:overflow-visible lg:px-[max(1rem,calc((100vw-1440px)/2+1rem))] lg:pr-[12vw]">
          {ITEMS.map((it) => (
            <li key={it.src} data-card className={`relative shrink-0 snap-center ${it.cls} ${it.offset > 0 ? "lg:mt-12" : it.offset < 0 ? "lg:-mt-12" : ""}`}>
              <figure className="group relative h-full w-full overflow-hidden bg-coal-700">
                <Image data-img src={it.src} alt={it.title} width={it.w} height={it.h} sizes="(min-width: 1024px) 620px, (min-width: 640px) 60vw, 86vw"
                  className="image-drift absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-coal/90 via-coal/10 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 p-5">
                  <p className="font-heading text-[19px] font-bold text-white md:text-[21px]">{it.title}</p>
                  <p className="mt-1 text-[13px] text-silver">{it.note}</p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>

        {/* Swipe position: tap a mark to go to that photo */}
        <div className="container-page relative mt-3 flex items-center justify-between lg:hidden">
          <div className="-ml-1.5 flex">
            {ITEMS.map((it, i) => (
              <button key={it.src} type="button" onClick={() => goTo(i)} aria-label={`Show ${it.title}`} aria-current={i === active || undefined} className="grid h-11 place-items-center px-1.5">
                <span className={`block h-1 rounded-full transition-[width,background-color] duration-300 ${i === active ? "w-8 bg-gold" : "w-4 bg-white/25"}`} />
              </button>
            ))}
          </div>
          <p aria-hidden="true" className="text-[12px] tracking-widest text-silver uppercase">
            {active === ITEMS.length - 1 ? "" : "Swipe → "}<span className="tabular-nums text-white">{active + 1}/{ITEMS.length}</span>
          </p>
        </div>

        <p data-fx="words" className="container-page relative mt-4 max-w-[640px] text-[12px] leading-6 text-silver-dim lg:mt-5">
          Shown: samples supplied by the manufacturer and frames from its demonstration footage. Tell us your container and we’ll confirm it suits the machine before you order.
        </p>
      </div>
    </section>
  );
}
