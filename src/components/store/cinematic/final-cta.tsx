"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { gsap, useSectionMotion } from "./motion";

export function FinalCta() {
  const root = useRef<HTMLElement>(null);
  useSectionMotion(root, ({ motion, mobile }, el) => {
    if (!motion) return;
    const q = gsap.utils.selector(el);
    gsap.fromTo(q("[data-bg]"), { scale: 1.15, yPercent: -6 }, { scale: 1, yPercent: 6, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
    gsap.timeline({ scrollTrigger: { trigger: el, start: mobile ? "top 75%" : "top 60%" }, defaults: { ease: "expo.out", duration: 1.3 } })
      .fromTo(q("[data-fade]"), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.1, duration: 1 }, 0.4);
  });

  return (
    <section ref={root} aria-labelledby="cta-title" className="relative isolate flex min-h-[88svh] items-center overflow-clip bg-coal py-24">
      <div data-bg className="absolute inset-0 -z-10 will-change-transform">
        <Image src="/images/machine/machine-front.jpg" alt="" fill sizes="100vw" className="image-drift object-cover object-[50%_45%]" />
      </div>
      <div className="cta-veil absolute inset-0 -z-10" />
      <div className="container-page text-center">
        <p data-fade className="cine-eyebrow">07 — Let’s talk</p>
        <h2 id="cta-title" data-fx="scatter" className="cine-display mx-auto mt-6 max-w-[16ch] text-[clamp(2.2rem,5.6vw,5.75rem)] text-white">
          <span className="block">Let’s build better</span>
          <span className="block text-gold-soft">packaging together.</span>
        </h2>
        <p data-fade className="mx-auto mt-7 max-w-[460px] text-[16px] leading-7 text-silver">
          Discover the right sealing solution for your packaging business.
        </p>
        <div data-fade className="mt-10 flex flex-wrap justify-center gap-3">
          <a href="#bulk-order" className="cine-btn cine-btn-gold">Request a Quote</a>
          <Link href="/contact" className="cine-btn cine-btn-ghost">Contact Our Team</Link>
        </div>
      </div>
    </section>
  );
}
