"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap, useSectionMotion } from "./motion";

/**
 * Pinned product reveal. Layers, back to front (z-index inside the stage):
 *   0 studio background · 5 outlined word and engineering lines · 10 text that has gone behind the machine
 *   20 the machine · 30 text in front of it
 * Text really changes depth, it is not faded out:
 *   - the headline exists twice, in front of and behind the machine. Both copies move as one while a soft mask wipes
 *     the front copy away, so the words sink through the machine.
 *   - each description settles clear of the machine, drops from z 30 to z 10 there (nothing overlaps, so the change
 *     cannot be seen), then slides behind the machine, which covers it.
 */

// x / y are percentages of the 1396×1127 machine image; side is where the description stands (1 right, -1 left).
const PARTS = [
  { n: "01", title: "Control panel", copy: "A front display with start and stop controls runs each sealing cycle.", x: 70.8, y: 19.6, side: 1, place: "motion-safe:md:top-[20svh]" },
  { n: "02", title: "Clear sealing-head guard", copy: "The sealing mechanism works behind a transparent cover, so the operator can watch every seal.", x: 50.5, y: 39, side: -1, place: "motion-safe:md:top-[30svh]" },
  { n: "03", title: "Container holder", copy: "The container is seated on the holder, centred beneath the sealing head, before the cycle starts.", x: 67.6, y: 76.5, side: 1, place: "motion-safe:md:top-[42svh]" },
] as const;

const LINES = ["Precision behind", "every seal."];
const INTRO = "A compact, enclosed sealing unit. The container sits on a holder beneath the sealing head, the mechanism works behind a clear guard, and each cycle is run from the front control panel.";

/** Timeline positions, in timeline units. */
const T = { title: 0.1, sink: 1.5, intro: 2.7, parts: 4.6, step: 2.7 };

const SHADOW = "[text-shadow:0_2px_24px_rgba(8,12,16,0.75)]";
const LEFT = "motion-safe:md:right-auto motion-safe:md:left-[max(1.5rem,calc(50%-720px))]";
const RIGHT = "motion-safe:md:left-auto motion-safe:md:right-[max(1.5rem,calc(50%-720px))]";
/** Phones: text stands below the machine. Tablet and up: beside it. */
const BLOCK = `motion-safe:absolute motion-safe:inset-x-4 motion-safe:top-[63svh] motion-safe:z-30 motion-safe:opacity-0 motion-safe:md:w-[min(340px,29vw)] ${SHADOW}`;

/*
 * The can from the hero lands in this machine's holder. Measured on the 1396×1127 machine image: holder axis x 853,
 * seat y 846, clear height under the sealing head 545–846. The can (can.webp, alpha box x 266–808, y 146–1328 of
 * 1075×1464) is scaled to 134 px wide, which leaves its lid 8 px under the head. Values are % of the image box.
 */
const SEAT = { left: "51.593%", top: "45.934%", width: "19.038%", height: "32.116%" };
/** The holder pin standing in front of the can (x 776–800, y 807–847), drawn again over it. */
const FRONT_PIN = "inset(71.606% 42.693% 24.845% 55.587% round 5px 5px 3px 3px)";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const inOut = gsap.parseEase("power2.inOut");
const out3 = gsap.parseEase("power3.out");

/**
 * Hand-off: as the hero scrolls away, its machine opens (the cover and the finished picture fade to the bare
 * mechanism), the can lifts out, tumbles through one full flip toward the viewer, and is pushed into this machine's
 * holder just as the section settles. Scrubbed by scroll, so it runs backwards too.
 *
 * The flying can is a fixed image drawn every frame between two live positions, the hero's can and the seat here,
 * so both ends line up exactly whatever either section is doing. At either end it hands over to the real element.
 * The hero's can is drawn from slightly above; this machine is seen at the can's own height, so during the push
 * into the holder the flying can crossfades to the straight-on picture (can-front.webp, same canvas and base line).
 * Returns the cleanup.
 */
function handoff(el: HTMLElement, stage: HTMLElement, mobile: boolean) {
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const from = hero?.querySelector<HTMLElement>("[data-can]");
  const seat = el.querySelector<HTMLElement>("[data-seat]");
  const glow = el.querySelector<HTMLElement>("[data-seat-glow]");
  if (!hero || !from || !seat) return () => {};
  const hq = gsap.utils.selector(hero);

  const fly = document.createElement("div");
  fly.setAttribute("aria-hidden", "true");
  const views = ["/images/assembly/can.webp", "/images/assembly/can-front.webp"].map((src) => {
    const im = document.createElement("img");
    im.src = src;
    im.alt = "";
    Object.assign(im.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
    return fly.appendChild(im);
  });
  const front = views[1];
  front.style.opacity = "0";
  Object.assign(fly.style, {
    position: "fixed", left: "0", top: "0", zIndex: "45", pointerEvents: "none", visibility: "hidden",
    willChange: "transform", filter: "drop-shadow(0 28px 26px rgba(0,0,0,0.38))",
  });
  document.body.appendChild(fly);
  seat.style.visibility = "hidden";

  const INSERT = 0.8; // flight, then a short push into the holder
  const SWING = mobile ? 0.1 : 0.15; // sideways bulge of the arc, in viewport widths
  const LIFT = mobile ? 0.12 : 0.2; // height of the arc, in viewport heights
  let landed = false;

  const render = (p: number) => {
    const flying = p > 0 && p < 1;
    from.style.visibility = p > 0 ? "hidden" : "";
    seat.style.visibility = p >= 1 ? "" : "hidden";
    fly.style.visibility = flying ? "visible" : "hidden";
    if (p >= 1 && !landed) {
      // Seated: the can settles on its base and the holder flashes once.
      gsap.fromTo(seat, { scaleY: 0.95, transformOrigin: "50% 90.7%" }, { scaleY: 1, duration: 0.7, ease: "elastic.out(1, 0.45)" });
      if (glow) gsap.fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 0.18, yoyo: true, repeat: 1, ease: "sine.inOut" });
    }
    landed = p >= 1;
    if (!flying) return;

    const a = from.getBoundingClientRect();
    const b = seat.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const ratio = a.height / a.width;
    const near = { y: by + b.height * 0.1, w: b.width * 1.3 }; // just in front of the holder, closer to the viewer
    let x: number, y: number, w: number, spin = 0, tilt = 0;
    if (p < INSERT) {
      const t = p / INSERT, e = inOut(t), arc = Math.sin(Math.PI * t);
      x = lerp(ax, bx, e) + arc * window.innerWidth * SWING;
      y = lerp(ay, near.y, e) - arc * window.innerHeight * LIFT;
      w = lerp(a.width, near.w, e) * (1 + 0.4 * arc); // grows as it comes toward the viewer
      spin = 360 * e; // one full flip, upright again before it is inserted
      tilt = mobile ? 0 : 38 * arc; // a tumble in depth, not just a turn on the screen
      front.style.opacity = "0";
    } else {
      const r = (p - INSERT) / (1 - INSERT), t = out3(r);
      x = bx; y = lerp(near.y, by, t); w = lerp(near.w, b.width, t);
      front.style.opacity = String(Math.min(1, r * 1.6)); // fully the seated picture before it lands
    }
    const h = w * ratio;
    fly.style.width = `${w}px`;
    fly.style.height = `${h}px`;
    fly.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) perspective(900px) rotateX(${tilt}deg) rotate(${spin}deg)`;
  };

  // Runs from the hero's last pinned frame (this section's top at the bottom of the screen) to this section pinning.
  const proxy = { p: 0 };
  const tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: "top bottom", end: "top top", scrub: mobile ? 0.4 : 0.6 } })
    // The hero machine opens: its finished picture and cover give way to the mechanism holding the can.
    .fromTo(hq("[data-complete], [data-cover]"), { opacity: 1 }, { opacity: 0, duration: 0.1, ease: "none", immediateRender: false }, 0)
    .fromTo(hq("[data-inner]"), { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "none", immediateRender: false }, 0)
    .fromTo(proxy, { p: 0 }, { p: 1, duration: 0.9, ease: "none", immediateRender: false, onUpdate: () => render(proxy.p) }, 0.1);

  return () => {
    tl.scrollTrigger?.kill();
    tl.kill();
    fly.remove();
    from.style.visibility = "";
    seat.style.visibility = "";
  };
}

const Words = ({ text }: { text: string }) => text.split(" ").map((w, i) => <span key={i}><span data-w className="inline-block">{w}</span>{" "}</span>);
const TitleLines = () => LINES.map((line, i) => <span key={line} data-line={i} className={`block ${i ? "text-gold-soft" : ""}`}>{line}</span>);
const TITLE = `cine-display text-center text-[clamp(2.4rem,8.4vw,8.5rem)] text-white ${SHADOW} motion-safe:absolute motion-safe:inset-x-0 motion-safe:top-[34svh] motion-safe:py-[0.6em] motion-safe:md:top-[44svh]`;

export function Engineering() {
  const root = useRef<HTMLElement>(null);

  useSectionMotion(root, ({ motion, mobile }, el) => {
    if (!motion) return; // reduced motion: the markup is a plain, readable layout
    const q = gsap.utils.selector(el);
    const stage = q("[data-stage]")[0] as HTMLElement;
    const box = q("[data-enter]")[0] as HTMLElement;
    const vw = (n: number) => (window.innerWidth * n) / 100;
    const shift = (side: number) => (mobile ? 0 : -side * vw(6)); // the machine leans away from the description being read

    // Phase 1 · the machine is revealed while the section scrolls up into place
    gsap.timeline({ scrollTrigger: { trigger: stage, start: "top 75%", end: "top top", scrub: 0.6 } })
      .fromTo(box, { autoAlpha: 0, scale: 0.84, yPercent: 14 }, { autoAlpha: 1, scale: 1, yPercent: 0, duration: 1, ease: "sine.out", force3D: true }, 0)
      .fromTo(q("[data-glow]"), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.4)
      .fromTo(q("[data-label]"), { autoAlpha: 0, x: -40 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 0.6);

    const undoHandoff = handoff(el, stage, mobile);

    const tl = gsap.timeline({
      defaults: { ease: "sine.inOut" },
      scrollTrigger: { trigger: stage, start: "top top", end: mobile ? "+=520%" : "+=680%", pin: true, scrub: mobile ? 0.4 : 0.6, invalidateOnRefresh: true },
    });
    const end = T.parts + PARTS.length * T.step;

    // Always moving, very slowly: background push-in, the outlined word gliding behind, the machine coming closer
    tl.fromTo(q("[data-camera]"), { scale: 1, yPercent: 0 }, { scale: 1.12, yPercent: -2, duration: end + 0.9, ease: "none", force3D: true }, 0)
      .fromTo(q("[data-word]"), { xPercent: 22 }, { xPercent: -22, duration: end + 0.9, ease: "none", force3D: true }, 0)
      .fromTo(q("[data-machine]"), { scale: 0.97 }, { scale: 1.03, duration: end, ease: "none", force3D: true }, 0)
      .fromTo(q("[data-rule]"), { scaleX: 0 }, { scaleX: 1, duration: 1.4, stagger: 0.2 }, 0.2)
      .fromTo(q("[data-sheen]"), { xPercent: -120 }, { xPercent: 220, duration: 1.8 }, 0.1);

    // Phase 2 · the headline crosses in front from both sides, sinks through the machine, and vanishes behind it
    [0, 1].forEach((i) => {
      const line = q(`[data-line="${i}"]`); // front and back copy together
      const from = i ? 1 : -1;
      tl.fromTo(line, { x: () => from * vw(95) }, { x: () => -from * vw(1.5), duration: 1.1, ease: "power2.out", force3D: true }, T.title + i * 0.15)
        .to(line, { x: () => from * vw(1), scale: 0.94, duration: 1.1, ease: "none" }, T.title + 1.1 + i * 0.15)
        .to(line, { x: 0, y: () => box.offsetTop + box.offsetHeight * 0.5 - ((line[0] as HTMLElement).offsetTop + (line[0].closest("[data-title]") as HTMLElement).offsetTop + (line[0] as HTMLElement).offsetHeight / 2), scale: mobile ? 0.5 : 0.42, duration: 0.85, ease: "power1.in" }, 2.45);
    });
    tl.set(q("[data-title]"), { autoAlpha: 1 }, 0.01)
      .fromTo(q("[data-title='front']"), { "--wipe": 0 }, { "--wipe": 1, duration: 0.85, ease: "none" }, T.sink)
      .to(q("[data-title='back'] [data-line]"), { autoAlpha: 0, duration: 0.25, ease: "none" }, 3.05);

    /** Slides a settled block behind the machine. It changes layer first, while it is still clear of it. */
    const goBehind = (block: HTMLElement, side: number, at: number) => {
      tl.set(block, { zIndex: 10 }, at)
        .to(block, {
          x: () => stage.offsetWidth / 2 + shift(side) - box.offsetHeight * 0.06 - (block.offsetLeft + block.offsetWidth / 2),
          y: () => (box.offsetTop + box.offsetHeight * 0.5 - (block.offsetTop + block.offsetHeight / 2)) * (mobile ? 1 : 0.35),
          scale: 0.68, duration: 0.85, ease: "power1.in", force3D: true,
        }, at + 0.01)
        .to(block, { autoAlpha: 0, duration: 0.2, ease: "none" }, at + 0.68);
    };

    // The introduction rises from below, is read, and follows the headline
    const intro = q("[data-intro-copy]")[0] as HTMLElement;
    tl.to(q("[data-machine]"), { x: () => shift(-1) * 0.7, duration: 0.9 }, T.intro - 0.3)
      .set(intro, { autoAlpha: 1 }, T.intro)
      .fromTo(intro.querySelectorAll("[data-w]"), { y: () => window.innerHeight * 0.3, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: { amount: 0.3 }, ease: "power2.out" }, T.intro);
    goBehind(intro, -1, T.parts - 0.55);

    // Phase 3 · one part at a time, from alternating sides
    PARTS.forEach((p, i) => {
      const at = T.parts + i * T.step;
      const s = p.side;
      const block = q(`[data-part="${i}"]`)[0] as HTMLElement;
      const b = gsap.utils.selector(block);
      tl.to(q("[data-machine]"), { x: () => shift(s), duration: 0.9 }, at - 0.1)
        .fromTo(q(`[data-pin="${i}"]`), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: "power2.out" }, at + 0.35)
        .fromTo(q(`[data-leader="${i}"]`), { scaleX: 0 }, { scaleX: 1, duration: 0.45 }, at + 0.5)
        .set(block, { autoAlpha: 1 }, at)
        // The whole block starts nearer the viewer, over the machine's edge, and eases out to its reading place
        .fromTo(block, { x: () => (mobile ? 0 : -s * vw(2)), scale: 1.06 }, { x: 0, scale: 1, duration: 1.75, ease: "sine.out", force3D: true }, at)
        // The number leads: right across the front of the machine, then back to its seat
        .fromTo(b("[data-num]"), { x: () => s * vw(70), autoAlpha: 0 }, { x: () => (mobile ? s * vw(28) : -s * vw(24)), y: () => (mobile ? -window.innerHeight * 0.2 : 0), scale: 1.25, autoAlpha: 1, duration: 0.6, ease: "power2.out" }, at)
        .to(b("[data-num]"), { x: 0, y: 0, scale: 1, duration: 0.65 }, at + 0.6)
        .fromTo(b("h3 [data-w]"), { x: () => s * vw(36), autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08, ease: "power2.out" }, at + 0.35)
        .fromTo(b("p [data-w]"), { x: () => s * vw(18), autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.5, stagger: { amount: 0.3 }, ease: "power2.out" }, at + 0.55)
        .to(q(`[data-pin="${i}"]`), { autoAlpha: 0, duration: 0.3 }, at + 2.1);
      goBehind(block, s, at + 1.85);
    });

    // Exit · the machine comes forward and the studio dims into the next section
    tl.to(q("[data-machine]"), { x: 0, yPercent: -4, scale: 1.08, duration: 0.9, ease: "sine.in" }, end)
      .to(q("[data-fade]"), { opacity: 0.6, duration: 0.9, ease: "none" }, end);

    return undoHandoff;
  });

  return (
    <section ref={root} id="technology" aria-labelledby="engineering-title" className="relative bg-coal">
      <div data-stage className="relative overflow-clip motion-safe:h-[100svh] motion-reduce:py-28">
        {/* 0 · Studio */}
        <div data-camera className="absolute inset-0 will-change-transform">
          <div aria-hidden="true" className="studio-light image-drift absolute inset-0 hidden light:block [--horizon:80%] [--lamp-x:20%] [--lamp-y:12%]" />
          <Image src="/images/machine/engineering-studio.webp" alt="" fill sizes="(min-width: 768px) 100vw, 190vw" className="light:opacity-0 image-drift object-cover object-[30%_50%] md:object-center" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,var(--color-coal)_0%,transparent_16%,transparent_84%,var(--color-coal)_100%)]" />

        {/* 5 · Technical lines and the outlined word */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] motion-reduce:hidden">
          <p className="absolute inset-x-0 top-[14svh] text-center font-heading text-[24vw] leading-none font-bold whitespace-nowrap text-transparent [-webkit-text-stroke:1px_color-mix(in_srgb,var(--color-silver)_19%,transparent)]">
            <span data-word className="inline-block will-change-transform">Precision</span>
          </p>
          <span data-rule className="absolute inset-x-0 top-[24svh] h-px origin-left bg-linear-to-r from-gold/50 via-white/12 to-transparent" />
          <span data-rule className="absolute inset-x-0 top-[80svh] hidden h-px origin-right bg-linear-to-l from-gold/50 via-white/12 to-transparent md:block" />
        </div>

        {/* Section label */}
        <div className="container-page relative z-30 motion-safe:absolute motion-safe:inset-x-0 motion-safe:top-20 md:motion-safe:top-28">
          <p data-label className="cine-eyebrow">02 — Machine engineering</p>
        </div>

        {/* 10 / 30 · Headline, behind and in front */}
        <p aria-hidden="true" data-title="back" className={`${TITLE} z-10 opacity-0 motion-reduce:hidden`}><TitleLines /></p>
        <h2
          id="engineering-title"
          data-title="front"
          className={`${TITLE} relative z-30 motion-safe:opacity-0 motion-reduce:mt-6 motion-safe:[mask-image:linear-gradient(100deg,transparent_calc(var(--wipe,0)*130%-30%),#000_calc(var(--wipe,0)*130%))]`}
        >
          <TitleLines />
        </h2>

        {/* 20 · The machine: the supplied file, unprocessed, at its own proportions */}
        <div data-enter className="relative z-20 mx-auto aspect-[1396/1127] motion-safe:absolute motion-safe:top-[13svh] motion-safe:left-1/2 motion-safe:-ml-[calc(var(--h)*0.6194)] motion-safe:h-(--h) motion-safe:opacity-0 motion-reduce:my-10 motion-reduce:w-[min(92vw,720px)] [--h:min(46svh,108vw)] md:[--h:min(74svh,48vw)] md:motion-safe:top-[calc(54svh-var(--h)/2)]">
          <div data-machine className="absolute inset-0 will-change-transform">
            <div data-glow aria-hidden="true" className="absolute inset-[-12%] bg-[radial-gradient(closest-side,rgba(246,49,25,0.16),rgba(150,175,190,0.09)_55%,transparent)]" />
            <div aria-hidden="true" className="absolute top-[93%] left-[14%] h-[9%] w-[72%] bg-[radial-gradient(closest-side,rgba(0,0,0,0.75),transparent)] light:opacity-60" />
            <div className="image-float absolute inset-0">
              <Image src="/images/machine/engineering-machine.webp" alt="Canup can-sealing machine, three-quarter view" fill unoptimized className="object-contain" />
              {/* A light passes over the body once, clipped to the machine's own outline */}
              <div aria-hidden="true" className="absolute inset-0 overflow-hidden [mask-image:url(/images/machine/engineering-machine.webp)] [mask-size:100%_100%] motion-reduce:hidden">
                <div data-sheen className="absolute inset-y-0 left-0 w-[45%] -translate-x-[120%] bg-[linear-gradient(100deg,transparent,rgba(255,255,255,0.2),transparent)]" />
              </div>
              {/* The can in the holder: the hero throws it here on scroll; without motion it simply stands here */}
              <div aria-hidden="true" data-seat-glow className="pointer-events-none absolute top-[71.5%] left-[51%] h-[7%] w-[20%] rounded-[50%] opacity-0 mix-blend-screen blur-[6px] bg-[radial-gradient(closest-side,rgba(120,170,255,0.95),rgba(60,110,255,0.3)_60%,transparent)]" />
              <div data-seat className="pointer-events-none absolute will-change-transform" style={SEAT}>
                <Image src="/images/assembly/can-front.webp" alt="Aluminium can seated in the holder" fill unoptimized sizes="20vw" className="object-contain" />
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ clipPath: FRONT_PIN }}>
                <Image src="/images/machine/engineering-machine.webp" alt="" fill unoptimized className="object-contain" />
              </div>
              {PARTS.map((p, i) => (
                <div key={p.n} data-pin={i} aria-hidden="true" className={`absolute flex -translate-y-1/2 items-center motion-safe:opacity-0 ${p.side < 0 ? "flex-row-reverse" : ""}`} style={p.side > 0 ? { left: `${p.x}%`, top: `${p.y}%` } : { right: `${100 - p.x}%`, top: `${p.y}%` }}>
                  <span className="relative grid h-[14px] w-[14px] place-items-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-gold/50 motion-reduce:animate-none" />
                    <span className="h-2 w-2 rounded-full bg-gold shadow-[0_0_14px_3px_rgba(246,49,25,0.7)]" />
                  </span>
                  <span data-leader={i} className={`mx-1.5 h-px w-8 bg-gold md:w-[7vw] ${p.side < 0 ? "origin-right" : "origin-left"}`} />
                  <span className="border border-gold/60 bg-coal/85 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-white backdrop-blur-sm">{p.n}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 30, then 10 · Descriptions */}
        <p data-intro-copy className={`${BLOCK} ${LEFT} text-[15px] leading-7 text-silver motion-safe:md:top-[52svh] motion-safe:md:w-[min(300px,27vw)] motion-reduce:relative motion-reduce:mx-auto motion-reduce:max-w-[640px] motion-reduce:px-4`}>
          <Words text={INTRO} />
        </p>
        <ol className="motion-reduce:container-page motion-reduce:relative motion-reduce:mt-12 motion-reduce:grid motion-reduce:gap-8 motion-reduce:md:grid-cols-3">
          {PARTS.map((p, i) => (
            <li key={p.n} data-part={i} className={`${BLOCK} ${p.side > 0 ? RIGHT : LEFT} ${p.place}`}>
              <p data-num className="w-fit font-heading text-[clamp(3.5rem,8vw,7rem)] leading-none font-bold text-gold">{p.n}</p>
              <h3 className="mt-2 font-heading text-[clamp(1.5rem,2.3vw,2.1rem)] leading-tight font-bold text-white"><Words text={p.title} /></h3>
              <p className="mt-3 text-[15px] leading-7 text-silver"><Words text={p.copy} /></p>
            </li>
          ))}
        </ol>
        <div data-fade className="pointer-events-none absolute inset-0 z-40 bg-coal opacity-0" />
      </div>
    </section>
  );
}
