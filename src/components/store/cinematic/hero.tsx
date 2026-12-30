"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import { gsap, useSectionMotion } from "./motion";
import { LOGO_WORD } from "@/lib/logo-paths";
import Link from "next/link";
import { ArrowRight } from "../icons";

/*
 * Scroll-driven machine assembly. Four supplied layers, never merged:
 *   background.webp 1672×941 · cover.webp / inner.webp / complete.webp 1097×1434 (shared canvas) · can.webp 1075×1464.
 * complete.webp (the supplied full-machine reference) is the picture at rest; the others animate.
 * Every position below is in pixels of the shared 1097×1434 machine canvas, measured from the assets
 * (alpha bounds and landmarks), and converted to percentages so the layout scales without drifting.
 */
const CANVAS = { w: 1097, h: 1434 };
const px = (x: number) => `${(x / CANVAS.w) * 100}%`;
const py = (y: number) => `${(y / CANVAS.h) * 100}%`;

const GEO = {
  innerOffsetY: 8, // inner feet (y 1385) onto the cover's feet (y 1393)
  feetY: 1393, // cover alpha bottom: floor contact line
  // can: its alpha box (x 266–808, y 146–1328 of 1075×1464) scaled to 191.4 px wide, centred on the holder axis
  // (x 562) and standing on the holder seat (y 962), which leaves its lid 23 px under the sealing ring (y 522)
  can: { scale: 191.4 / 543, axisX: 562, seatY: 962, srcW: 1075, srcH: 1464, srcCx: 537, srcBottom: 1328 },
  frontPin: { x0: 584, x1: 626, y0: 952, y1: 984 }, // holder pin that stands in front of the can
  head: { x0: 200, x1: 900, y0: 245, bodyY: 500, plateX0: 340, plateX1: 790, plateBottom: 521 }, // moving sealing head
  sealDrop: 29, // head travel to meet the lid (ring bottom 522 → can lid 545, plus 6 px contact)
  ring: { x0: 395, x1: 755, y0: 486, y1: 520 }, // blue ring under the head
  lid: { x: 562, y: 545 },
  calloutEndX: 1010, // leader lines end just past the frame's right edge (alpha x 980)
  callouts: [
    { label: "Sealing head", x: 575, y: 395 },
    { label: "Container holder", x: 722, y: 975 }, // right edge of the holder flange, clear of the can (x 466–658)
  ],
} as const;

const CAN_H = GEO.can.srcH * GEO.can.scale; // can element height in canvas px
const canBox: CSSProperties = {
  left: px(GEO.can.axisX - GEO.can.srcCx * GEO.can.scale),
  top: py(GEO.innerOffsetY + GEO.can.seatY - GEO.can.srcBottom * GEO.can.scale),
  width: px(GEO.can.srcW * GEO.can.scale),
  height: py(CAN_H),
};
/** Drop that stands the can on the floor line, as a share of its own height. */
const CAN_FLOOR_YPCT = ((GEO.feetY - (GEO.can.seatY + GEO.innerOffsetY)) / CAN_H) * 100;
/** Inner layers sit 8 px lower so their feet meet the cover's; done with `top`, leaving transforms to GSAP. */
const innerRig: CSSProperties = { top: py(GEO.innerOffsetY), height: "100%" };

/** Head region in canvas coordinates: the head body, plus the ring plate only below y 500 (so the panel beside it never moves). */
function headClip(d: number) {
  const h = GEO.head;
  const pts: [number, number][] = [
    [h.x0, h.y0], [h.x1, h.y0], [h.x1, h.bodyY + d], [h.plateX1, h.bodyY + d],
    [h.plateX1, h.plateBottom + d], [h.plateX0, h.plateBottom + d], [h.plateX0, h.bodyY + d], [h.x0, h.bodyY + d],
  ];
  return `polygon(${pts.map(([x, y]) => `${px(x)} ${py(y)}`).join(", ")})`;
}

const SCENES = [
  { title: "Precision Meets Innovation", copy: "Advanced can sealing technology engineered for reliable performance.", cta: "Explore the machines" },
  { title: "Engineered From Within", copy: "Precision components designed for consistent sealing performance.", cta: "View machine specs" },
  { title: "Every Seal. Perfectly Precise.", copy: "Advanced sealing technology delivering dependable results.", cta: "Find your sealer" },
  { title: "Built for Consistency", copy: "Designed for accuracy, efficiency and dependable production.", cta: "Compare models" },
  { title: "Performance That Powers Production", copy: "Discover reliable packaging solutions for modern industries.", cta: "Explore our solutions" },
] as const;

const layer = "pointer-events-none absolute inset-0 h-full w-full select-none";
// The supplied files are already compact WebP: served as-is (no second lossy encode) and fetched up front.
const img = (src: string) => ({ src: `/images/assembly/${src}`, unoptimized: true, loading: "eager" as const, draggable: false });
/** Giant word drawn between the background and the machine layers, so the machine stands in front of it. */
// It is the logo's own wordmark (vector outlines, not a font), cut at the gaps between its letters so each can lift in.
const WORD_SHAPES = LOGO_WORD.match(/M[^M]*/g) ?? [];
const DEPTH_LETTERS = [
  { shapes: [0], from: 90, to: 146.5 }, // C
  { shapes: [1, 2], from: 146.5, to: 195.5 }, // a (with its counter)
  { shapes: [3], from: 195.5, to: 244 }, // n
  { shapes: [4], from: 244, to: 293.5 }, // u
  { shapes: [5, 6], from: 293.5, to: 337 }, // p (with its counter)
].map((l) => ({ d: l.shapes.map((i) => WORD_SHAPES[i]).join(""), x: l.from, w: l.to - l.from }));
const WORD_Y = 10, WORD_H = 69.2; // top of the C to the foot of the p, in logo units

const FLOOR_SHADOW = "absolute left-[8%] h-[5%] w-[84%] rounded-[50%] bg-black/70 blur-md";

export function Hero() {
  const root = useRef<HTMLElement>(null);

  // Load intro: the opening waits for the background and machine images (or 2 s), so it never animates over
  // half-loaded pictures. Then the machine rises (CSS, restarted by data-ready), the depth word lifts in behind it
  // a beat later, and the side headlines follow. The CSS also carries a fallback schedule (~2.4 s) that runs
  // without this script; once that has begun, data-ready is skipped so the intro never replays.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const imgs = Array.from(el.querySelectorAll<HTMLImageElement>("img[data-intro]"));
    const loaded = Promise.all(imgs.map((im) => (im.complete ? Promise.resolve() : im.decode().catch(() => undefined))));
    const timeout = new Promise((r) => setTimeout(r, 2000));
    /** Milliseconds since the fallback intro was scheduled (its CSS animation's own clock). */
    const fallbackClock = () => {
      const t = el.querySelector(".asm-in")?.getAnimations()[0]?.currentTime;
      return typeof t === "number" ? t : performance.now();
    };
    let ctx: gsap.Context | undefined;
    let cancelled = false;
    Promise.race([loaded, timeout]).then(() => {
      if (cancelled) return;
      if (fallbackClock() < 2200) el.dataset.ready = "1";
      if (reduced) return;
      ctx = gsap.context(() => {
        gsap.fromTo("[data-depth-ch]",
          { yPercent: 110, autoAlpha: 0, filter: "blur(14px)", scale: 1.15 },
          { yPercent: 0, autoAlpha: 1, filter: "blur(0px)", scale: 1, duration: 1.8, delay: 0.7, stagger: { each: 0.12, from: "center" }, ease: "expo.out" });
      }, el);
    });
    return () => { cancelled = true; ctx?.revert(); };
  }, []);

  useSectionMotion(root, ({ motion, mobile }, el) => {
    if (!motion) return;
    const q = gsap.utils.selector(el);
    const stage = q("[data-stage]")[0] as HTMLElement;
    const scenes = q("[data-scene]") as HTMLElement[];
    const head = { d: 0 };
    const headWrap = q("[data-head]")[0] as HTMLElement;
    const headImg = q("[data-head-img]")[0] as HTMLElement;
    const setHead = () => {
      headWrap.style.clipPath = headClip(head.d);
      gsap.set(headImg, { yPercent: (head.d / CANVAS.h) * 100 });
    };

    // Horizontal targets as a fraction of the viewport width, measured from the (static) stage centre.
    const to = (frac: number) => () => {
      const r = stage.getBoundingClientRect();
      return window.innerWidth * frac - (r.left + r.width / 2);
    };
    const SPLIT = mobile ? { cover: 0.25, inner: 0.75, scale: 0.56 } : { cover: 0.2, inner: 0.8, scale: 0.82 };
    const HOME = mobile ? 0.5 : 0.63; // where the mechanism works, and the machine finally reassembles
    const OFF = mobile ? -0.7 : -0.3; // the cover leaves the frame to the left

    const tl = gsap.timeline({
      defaults: { ease: "sine.inOut" },
      scrollTrigger: { trigger: el, start: "top top", end: mobile ? "+=340%" : "+=460%", pin: true, scrub: mobile ? 0.4 : 0.6, invalidateOnRefresh: true },
    });

    // Text: headline words arrive from alternating sides, then the copy rises; they leave crossing over.
    // Depth: text layers sit in front of the stage (z-20) while they arrive from the screen edge, then drop
    // behind it (z-0) and travel into the machine as they leave, so the machine closes over them.
    const wrapOf = (node: Element) => node.closest("[data-scene-wrap]") as HTMLElement;
    /** Layout centre of a node in viewport px, ignoring GSAP transforms (offsets from its positioned wrapper). */
    const centre = (node: HTMLElement) => {
      const wrap = wrapOf(node);
      const r = wrap.getBoundingClientRect();
      let x = node.offsetWidth / 2, y = node.offsetHeight / 2;
      for (let n: HTMLElement | null = node; n && n !== wrap; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
      return { x: r.left + x, y: r.top + y };
    };
    const machineY = () => { const r = stage.getBoundingClientRect(); return r.top + r.height * 0.45; };
    /** Where scene i's text disappears: into the machine part standing nearest (scene 1: the split halves). */
    const intoMachine = (i: number) => ({
      x: (k: number, t: HTMLElement) => window.innerWidth * (i === 0 ? (k % 2 ? SPLIT.inner : SPLIT.cover) : HOME) - centre(t).x,
      y: (_: number, t: HTMLElement) => (machineY() - centre(t).y) * (mobile ? 0.9 : 0.25),
    });

    const textIn = (i: number, at: number) => {
      const s = gsap.utils.selector(scenes[i]);
      tl.set(wrapOf(scenes[i]), { zIndex: 20 }, at)
        .set(scenes[i], { autoAlpha: 1 }, at)
        .fromTo(s("[data-eyebrow]"), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" }, at)
        .fromTo(s("[data-w]"), { autoAlpha: 0, x: (k: number) => (k % 2 ? 1 : -1) * window.innerWidth * (mobile ? 0.4 : 0.3), y: (k: number) => (k % 3 - 1) * window.innerHeight * (mobile ? 0.04 : 0.08), rotation: (k: number) => (mobile ? 0 : k % 2 ? 6 : -6), scale: mobile ? 1 : 1.2 }, { autoAlpha: 1, x: 0, y: 0, rotation: 0, scale: 1, duration: 0.6, stagger: mobile ? 0.04 : 0.06, ease: "power2.out", force3D: true }, at + 0.05)
        .fromTo(s("[data-copy]"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.08, ease: "power2.out" }, at + 0.25);
    };
    const textOut = (i: number, at: number) => {
      const s = gsap.utils.selector(scenes[i]);
      const into = intoMachine(i);
      tl.set(wrapOf(scenes[i]), { zIndex: 0 }, at)
        .to(s("[data-w]"), { x: into.x, y: into.y, rotation: 0, scale: 0.55, duration: 0.5, stagger: 0.03, ease: "power2.in" }, at)
        .to(s("[data-eyebrow], [data-copy]"), { x: into.x, y: into.y, scale: 0.6, duration: 0.45, ease: "power2.in" }, at)
        .to(s("[data-w], [data-eyebrow], [data-copy]"), { autoAlpha: 0, duration: 0.15, ease: "none" }, at + 0.42)
        .set(scenes[i], { autoAlpha: 0 }, at + 0.6);
    };

    // Camera: one slow push-in on the background from the first scene to the last, so no part of the scroll is ever still.
    tl.fromTo(q("[data-camera]"), { scale: 1, xPercent: 0 }, { scale: 1.18, xPercent: -3, duration: 9.2, ease: "none", force3D: true }, 0);
    tl.to(q("[data-cue]"), { autoAlpha: 0, y: 20, duration: 0.2, ease: "power1.in" }, 0);
    tl.to(q("[data-depth]"), { yPercent: -18, scale: 1.12, autoAlpha: 0, duration: 1.1, ease: "power2.in" }, 0.05);
    // Side headlines retreat behind the machine: they drop under the stage and slide toward the centre, fading there.
    // Explicit start values so GSAP never records them mid-way through their CSS entrance.
    tl.set(q("[data-side-layer]"), { zIndex: 0 }, 0.01)
      .fromTo(q("[data-side]"), { autoAlpha: 1, x: 0, scale: 1 }, {
      x: (k: number) => (k === 0 ? 1 : -1) * window.innerWidth * (mobile ? 0.12 : 0.3), scale: 0.88, duration: 0.7, ease: "power2.in", immediateRender: false,
    }, 0)
      .to(q("[data-side]"), { autoAlpha: 0, duration: 0.25, ease: "power1.in" }, 0.45);

    // Scene 1 · the complete machine splits: cover left, mechanism right, can down to the floor between them
    // Phones skip the 3D turn: flat moves stay cheap on mobile GPUs and read the same at that size.
    tl.to(q("[data-cover]"), { x: to(SPLIT.cover), scale: SPLIT.scale, rotationY: mobile ? 0 : 22, duration: 1.05, force3D: true }, 0.05)
      .to(q("[data-inner]"), { x: to(SPLIT.inner), scale: SPLIT.scale, rotationY: mobile ? 0 : -18, duration: 1.05, force3D: true }, 0.05)
      .to(q("[data-inner]"), { opacity: 1, duration: 0.2, ease: "power1.out" }, 0.05)
      .to(q("[data-complete]"), { opacity: 0, duration: 0.22, ease: "power1.in" }, 0.05)
      .to(q("[data-cover-reflect]"), { opacity: 0.6, duration: 0.25 }, 0.05)
      .to(q("[data-can]"), { yPercent: CAN_FLOOR_YPCT, duration: 0.9 }, 0.15);
    textIn(0, 0.55);

    // Scene 2 · the cover leaves, the mechanism takes its working position, the can stays in front of it
    textOut(0, 1.6);
    tl.to(q("[data-cover]"), { x: to(OFF), opacity: 0, duration: 1 }, 1.75)
      .to(q("[data-inner]"), { x: to(HOME), scale: 1, rotationY: 0, duration: 1 }, 1.75)
      .to(q("[data-can]"), { x: to(HOME), duration: 1 }, 1.75)
      .to(q("[data-spot]"), { x: to(HOME), duration: 1 }, 1.75)
      .fromTo(q("[data-callout]"), { autoAlpha: 0, x: -12 }, { autoAlpha: 1, x: 0, duration: 0.35, stagger: 0.12, ease: "power2.out" }, 2.6);
    textIn(1, 2.5);

    // Scene 3 · the can rises from the floor into the holder, under the sealing head
    textOut(1, 3.4);
    tl.to(q("[data-callout]"), { autoAlpha: 0, duration: 0.3 }, 3.4)
      .to(q("[data-can]"), { yPercent: 0, duration: 0.8, ease: "power3.out" }, 3.55)
      .to(q("[data-pin]"), { opacity: 1, duration: 0.1, ease: "none" }, 4.25) // pin in front only once the can is seated
      .fromTo(q("[data-lid-glow]"), { opacity: 0 }, { opacity: 0.6, duration: 0.35 }, 4.2);
    textIn(2, 4.0);

    // Scene 4 · the head lowers onto the lid, seals under blue light, and lifts back; the can stays put
    textOut(2, 4.9);
    tl.to(head, { d: GEO.sealDrop, duration: 0.5, ease: "power2.in", onUpdate: setHead }, 5.0)
      .to(q("[data-ring-glow]"), { opacity: 1, duration: 0.25 }, 5.4)
      .to(q("[data-lid-glow]"), { opacity: 1, duration: 0.25 }, 5.4)
      .to(q("[data-ring-glow]"), { opacity: 0.55, duration: 0.15, repeat: 3, yoyo: true, ease: "sine.inOut" }, 5.65)
      .to(head, { d: 0, duration: 0.5, ease: "power2.out", onUpdate: setHead }, 6.1)
      .to(q("[data-ring-glow], [data-lid-glow]"), { opacity: 0, duration: 0.35 }, 6.15);
    textIn(3, 5.2);

    // Scene 5 · the cover returns over the mechanism and the machine is whole again
    textOut(3, 7.0);
    tl.set(q("[data-complete]"), { x: to(HOME) }, 7.0)
      .to(q("[data-cover]"), { x: to(HOME), scale: 1, rotationY: 0, opacity: 1, duration: 0.95 }, 7.1)
      .to(q("[data-complete]"), { opacity: 1, duration: 0.3, ease: "power1.out" }, 7.85)
      .to(q("[data-cover-reflect]"), { opacity: 0, duration: 0.3 }, 7.85)
      .to(q("[data-inner]"), { opacity: 0, duration: 0.2 }, 7.95)
      .to(q("[data-spot]"), { opacity: 1, duration: 0.6 }, 7.6)
      .fromTo(q("[data-depth]"), { yPercent: 18, scale: 0.92, autoAlpha: 0 }, { yPercent: 0, scale: 1, autoAlpha: 1, duration: 0.9, ease: "power3.out", immediateRender: false }, 7.7);
    textIn(4, 7.8);
    tl.to({}, { duration: 0.7 }); // hold the finished frame before the page moves on

    return () => { head.d = 0; setHead(); };
  });

  return (
    <section ref={root} data-hero aria-labelledby="hero-title" className="relative h-[100svh] min-h-[560px] overflow-clip bg-coal">
      {/* 1 · Background: full-bleed, slow drift */}
      {/* Light theme: the same studio, lit bright (globals.css studio-light); it moves with the camera like the photo. */}
      <div data-camera aria-hidden="true" className="studio-light image-drift pointer-events-none absolute inset-0 hidden light:block [--horizon:74%]" />
      <Image {...img("background.webp")} data-intro data-camera alt="" fill sizes="100vw" fetchPriority="high" className="light:opacity-0 image-drift object-cover object-[78%_50%] md:object-center" />

      {/* Depth word: after the background, before the stage, so every machine layer passes in front of it */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[17svh] flex justify-center select-none md:top-[24svh]">
        <p data-depth className="flex text-[24vw] text-white/12 light:text-white/[0.07] md:text-[18.5vw]">
          {DEPTH_LETTERS.map((l) => (
            <span key={l.x} className="block overflow-hidden">
              <svg data-depth-ch viewBox={`${l.x} ${WORD_Y} ${l.w} ${WORD_H}`} className="block h-[1em] w-auto opacity-0 motion-reduce:opacity-100">
                <path d={l.d} fill="currentColor" fillRule="evenodd" />
              </svg>
            </span>
          ))}
        </p>
      </div>

      {/* Side headlines: in front of the machine (z-20) as they slide in from the screen edges on load; on scroll
          they drop behind it (z-0) and slide in under it. Below the machine on phones. */}
      <div data-side-layer aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[60svh] z-20 motion-reduce:hidden md:top-1/2">
        <div className="container-page relative flex justify-between gap-6 md:-translate-y-1/2">
          <div className="max-w-[46%] md:w-[min(24vw,300px)]">
            <div data-side className="side-in-l">
              <p className="cine-eyebrow">Canup</p>
              <p className="cine-display mt-3 text-[clamp(1.1rem,1.9vw,1.9rem)] text-white">Intelligent Can Sealing Machine</p>
              <span className="mt-4 block h-px w-16 bg-gold/70" />
            </div>
          </div>
          <div className="max-w-[46%] text-right md:w-[min(24vw,300px)]">
            <div data-side className="side-in-r">
              <p className="cine-eyebrow whitespace-nowrap max-md:tracking-[0.16em] max-md:before:hidden">Scroll to explore</p>
              <p className="cine-display mt-3 text-[clamp(1.1rem,1.9vw,1.9rem)] text-white">Engineered for <span className="text-gold-soft">perfect sealing.</span></p>
              <span className="mt-4 ml-auto block h-px w-16 bg-gold/70" />
            </div>
          </div>
        </div>
      </div>

      {/* Machine stage: a box at the shared canvas ratio, centred, starting just below the navbar (64px, 88px from lg). Layers move inside it on their own paths. */}
      <div data-stage className="absolute top-[calc(4rem+2svh)] z-10 left-1/2 aspect-[1097/1434] h-[47svh] -translate-x-1/2 [perspective:1800px] md:top-[calc(4rem+4svh)] md:h-[76svh] lg:top-[calc(88px+3svh)]">
        <div className="asm-in absolute inset-0 [transform-style:preserve-3d]">
          {/* Spotlight: a soft warm pool that follows the machine */}
          <div data-spot aria-hidden="true" className="pointer-events-none absolute -inset-x-[60%] -inset-y-[10%] opacity-50 bg-[radial-gradient(40%_50%_at_50%_55%,rgba(255,255,255,0.10),transparent_70%)]" />

          {/* 2a · Inner mechanism (hidden while the cover is on) */}
          <div data-inner className="absolute inset-x-0 opacity-0 will-change-transform [transform-origin:50%_97%]" style={innerRig}>
            <div aria-hidden="true" className={FLOOR_SHADOW} style={{ top: `calc(${py(GEO.feetY - GEO.innerOffsetY)} - 2.5%)` }} />
            <Image {...img("inner.webp")} alt="Inner sealing mechanism of the Canup machine" width={1097} height={1434} className={layer} />
          </div>

          {/* Can: its own layer, seated on the holder at rest */}
          <div data-can className="absolute will-change-transform" style={canBox}>
            <Image {...img("can.webp")} alt="Aluminium can" width={1075} height={1464} className="h-full w-full select-none" />
          </div>

          {/* 2b · Parts of the mechanism drawn in front of the can; moves with 2a */}
          <div data-inner className="pointer-events-none absolute inset-x-0 opacity-0 will-change-transform [transform-origin:50%_97%]" style={innerRig}>
            {/* front holder pin, redrawn from the same image; shown once the can sits in the holder */}
            <div data-pin aria-hidden="true" className="absolute inset-0 opacity-0" style={{ clipPath: `inset(${py(GEO.frontPin.y0)} ${px(CANVAS.w - GEO.frontPin.x1)} ${py(CANVAS.h - GEO.frontPin.y1)} ${px(GEO.frontPin.x0)} round 6px)` }}>
              <Image {...img("inner.webp")} alt="" width={1097} height={1434} className={layer} />
            </div>
            {/* sealing head: the same image, clipped to the head and moved as one piece */}
            <div data-head aria-hidden="true" className="absolute inset-0" style={{ clipPath: headClip(0) }}>
              <div data-head-img className="absolute inset-0 will-change-transform">
                <Image {...img("inner.webp")} alt="" width={1097} height={1434} className={layer} />
                <div data-ring-glow className="absolute opacity-0 mix-blend-screen blur-[3px] bg-[radial-gradient(50%_50%_at_50%_50%,rgba(90,150,255,0.95),rgba(60,110,255,0.35)_55%,transparent_75%)]"
                  style={{ left: px(GEO.ring.x0), top: py(GEO.ring.y0), width: px(GEO.ring.x1 - GEO.ring.x0), height: py(GEO.ring.y1 - GEO.ring.y0 + 24) }} />
              </div>
            </div>
            {/* light on the contact area */}
            <div aria-hidden="true" className="absolute h-[6%] w-[30%] -translate-x-1/2 -translate-y-1/2" style={{ left: px(GEO.lid.x), top: py(GEO.lid.y) }}>
              <div data-lid-glow className="h-full w-full rounded-[50%] opacity-0 mix-blend-screen bg-[radial-gradient(closest-side,rgba(120,170,255,0.75),rgba(80,130,255,0.2)_60%,transparent)]" />
            </div>
            {/* technical highlights (desktop): leader from the part to just past the frame, label beyond it */}
            {GEO.callouts.map((c) => (
              <div key={c.label} className="absolute hidden -translate-y-1/2 md:block" style={{ left: px(c.x), top: py(c.y), width: px(GEO.calloutEndX - c.x) }}>
                <div data-callout className="invisible relative flex items-center">
                  <span className="-ml-1 h-2 w-2 shrink-0 rounded-full bg-gold ring-4 ring-gold/25" />
                  <span className="h-px flex-1 bg-gold/70" />
                  <span className="absolute left-full pl-3 text-[10px] font-semibold tracking-[0.24em] whitespace-nowrap text-gold-soft uppercase">{c.label}</span>
                </div>
              </div>
            ))}
          </div>

          {/* 3 · Outer cover on top, carrying its own floor shadow and reflection */}
          <div data-cover className="absolute inset-0 will-change-transform [transform-origin:50%_97%]">
            <div aria-hidden="true" className={FLOOR_SHADOW} style={{ top: `calc(${py(GEO.feetY)} - 2.5%)` }} />
            <div data-cover-reflect aria-hidden="true" className="absolute inset-x-0 h-full opacity-0 [mask-image:linear-gradient(180deg,rgba(0,0,0,0.35),transparent_28%)]" style={{ top: `calc(${py(GEO.feetY)} * 2 - 100%)` }}>
              <Image {...img("cover.webp")} alt="" width={1097} height={1434} className={`${layer} -scale-y-100`} />
            </div>
            <Image {...img("cover.webp")} alt="" width={1097} height={1434} className={layer} />
          </div>

          {/* 4 · The complete machine (the supplied reference, same canvas as the cover): the full picture at rest.
                 It hands over to the separate layers as they split, and returns once they are back together. */}
          <div data-complete className="absolute inset-0 will-change-transform">
            <div aria-hidden="true" className="absolute inset-x-0 h-full opacity-60 light:opacity-35 [mask-image:linear-gradient(180deg,rgba(0,0,0,0.35),transparent_28%)]" style={{ top: `calc(${py(GEO.feetY)} * 2 - 100%)` }}>
              <Image {...img("complete.webp")} alt="" width={1097} height={1434} className={`${layer} -scale-y-100`} />
            </div>
            <Image {...img("complete.webp")} alt="Canup intelligent can sealing machine with a can in the holder" width={1097} height={1434} fetchPriority="high" data-intro className={layer} />
          </div>
        </div>
      </div>

      {/* Copy: one scene at a time, in the open space. Scene 1 sits between the split parts; the rest on the left (desktop) or below (phones). */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[10svh] md:inset-y-0">
        <div className="container-page relative h-[30svh] md:h-full">
          {SCENES.map((s, i) => (
            <div key={s.title} data-scene-wrap className={`absolute inset-x-4 bottom-0 z-20 ${i === 0
              ? "md:inset-x-auto md:top-[16svh] md:bottom-auto md:left-1/2 md:w-[min(30vw,440px)] md:-translate-x-1/2 md:text-center"
              : "md:inset-x-auto md:top-1/2 md:bottom-auto md:left-6 md:w-[min(36vw,520px)] md:-translate-y-1/2 xl:left-4 motion-reduce:hidden"}`}>
              <div data-scene className={`invisible ${i === 0 ? "motion-reduce:visible" : ""}`}>
                <p data-eyebrow className="cine-eyebrow">0{i + 1} <span className="text-silver-dim">/ 05</span></p>
                {(() => {
                  const words = s.title.split(" ").map((w, k) => <span key={k} data-w className="mr-[0.22em] inline-block last:mr-0">{w}</span>);
                  const cls = `cine-display mt-3 text-white ${i === 0 ? "text-[clamp(1.75rem,2.9vw,3rem)]" : "text-[clamp(1.9rem,3.8vw,3.6rem)]"}`;
                  return i === 0 ? <h1 id="hero-title" className={cls}>{words}</h1> : <h2 className={cls}>{words}</h2>;
                })()}
                <p data-copy className={`mt-4 text-[15px] leading-7 text-silver md:text-[17px] md:leading-8 ${i === 0 ? "md:mx-auto md:max-w-[380px]" : "max-w-[420px]"}`}>{s.copy}</p>
                {/* Every scene ends on a way to the products, worded for what the scene shows. Animated in with the copy. */}
                <div data-copy className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 md:mt-7 ${i === 0 ? "md:justify-center" : ""}`}>
                  <Link href="/shop" className="hero-cta cine-btn cine-btn-gold group pointer-events-auto gap-3! pr-2! pl-6! md:min-h-[52px]! max-md:min-h-10! max-md:gap-2! max-md:pr-1.5! max-md:pl-4! max-md:text-[11px]! max-md:tracking-[0.12em]! max-md:bg-gold/70! max-md:backdrop-blur-sm max-md:border max-md:border-snow/20">
                    {s.cta}
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-snow/20 transition-transform duration-300 group-hover:translate-x-1 md:h-9 md:w-9" aria-hidden="true"><ArrowRight className="h-3.5 w-3.5 md:h-4 md:w-4" /></span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>


      {/* Scroll cue: a quiet line dropping towards the dock (phones: the dock alone, the copy needs the room) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 motion-reduce:hidden">
        <a data-cue href="#technology" aria-label="Scroll to explore" className="flex flex-col items-center">
          <span className="relative h-12 w-px overflow-hidden bg-white/15"><span className="absolute inset-x-0 top-0 h-1/2 animate-[cueDrop_2s_ease-in-out_infinite] bg-gold" /></span>
        </a>
      </div>
    </section>
  );
}
