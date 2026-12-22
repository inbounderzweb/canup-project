"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./motion";

/**
 * Lenis smooth scrolling for the homepage only (wheel and touch), driven by GSAP's ticker so ScrollTrigger stays
 * in sync. Skipped entirely when the visitor prefers reduced motion.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // lerp (not duration): the page chases the wheel at a steady rate, so ticks blend into one glide. A fixed duration
    // restarts its fast-then-slow easing on every tick, which feels like a series of lurches.
    // syncTouch: phones get the same eased, momentum scrolling as the wheel instead of the raw native scroll,
    // so pinned and scrubbed sections move in one continuous glide under the finger.
    const lenis = new Lenis({ lerp: 0.06, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.085, touchInertiaExponent: 1.6, anchors: { offset: -72 } });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    // Web fonts change text heights after first paint: re-measure so every pin starts where its section really is.
    let alive = true;
    document.fonts.ready.then(() => { if (alive) ScrollTrigger.refresh(); });
    // The slow image loops only run while they are near the screen, so the scroll never pays for motion nobody sees.
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute("data-offscreen", !e.isIntersecting)), { rootMargin: "20% 0px" });
    document.querySelectorAll(".band-run, .image-drift, .image-float, .brand-pattern, .asm-in").forEach((el) => io.observe(el));
    // Pinned sections store the scroll position where they start. If anything above one changes height afterwards, that
    // value is stale and two sections pin on top of each other. So compare the stored starts with the real ones when the
    // page changes height and when scrolling stops, and re-measure if any has moved.
    const verifyPins = () => {
      const moved = ScrollTrigger.getAll().some((t) => t.pin?.parentElement && Math.abs(t.pin.parentElement.getBoundingClientRect().top + window.scrollY - t.start) > 2);
      if (moved) ScrollTrigger.refresh();
    };
    let timer = 0;
    const heights = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(verifyPins, 150); });
    heights.observe(document.body);
    ScrollTrigger.addEventListener("scrollEnd", verifyPins);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      heights.disconnect();
      ScrollTrigger.removeEventListener("scrollEnd", verifyPins);
      io.disconnect();
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);
  return null;
}
