"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useSectionMotion } from "./motion";
import { LazyVideo } from "./lazy-video";

// Every clip is cut from the manufacturer's own demonstration video; descriptions only state what it shows.
const STAGES = [
  { n: "01", title: "Container Placement", copy: "A filled container, lid in place, is set onto the machine’s container holder.", video: "container-placement" },
  { n: "02", title: "Precise Alignment", copy: "The container sits centred beneath the sealing head, so the lid meets the rim squarely.", video: "precise-alignment" },
  { n: "03", title: "Sealing Process", copy: "The container is raised into the sealing head, which closes the lid onto the rim.", video: "sealing-process" },
  { n: "04", title: "Finished Product", copy: "The sealed container comes off the holder. In the demonstration, the easy-open lid is then pulled back by hand.", video: "final-reveal" },
] as const;

const src = (v: string) => `/videos/${v}.mp4`;
const poster = (v: string) => `/images/process/${v}.jpg`;

export function Process() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [furthest, setFurthest] = useState(-2); // desktop clips up to furthest + 1 may load; -2 = none (desktop player not near yet)
  const [furthestM, setFurthestM] = useState(-2); // same, for the mobile card stack (separate, so hidden clips never download)
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const mVideos = useRef<(HTMLVideoElement | null)[]>([]);
  const running = useRef(false); // the active player (desktop or mobile) is on screen
  const mode = useRef<"d" | "m">("d");

  // Only the active stage's clip plays; every other clip, in either layout, is paused.
  useEffect(() => {
    const live = mode.current === "d" ? videos.current : mVideos.current;
    [...videos.current, ...mVideos.current].forEach((v) => {
      if (!v) return;
      if (v === live[active] && running.current) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
    });
  }, [active]);

  /**
   * Phones and tablets: one dominant card at a time. The stack pins for the whole sequence; each scroll step lifts
   * the next card up over the current one, which sinks back (smaller, dimmed, peeking above) while the step text
   * swaps underneath. Every stage owns its own slice of the timeline.
   */
  const stackMotion = (el: HTMLElement) => {
    mode.current = "m";
    const q = gsap.utils.selector(el);
    const pin = q("[data-m-pin]")[0];
    const stack = q("[data-m-stack]")[0];
    const float = q("[data-m-float]")[0];
    const cards = q("[data-m-card]");
    const inners = q("[data-m-inner]");
    const dims = q("[data-m-dim]");
    const copies = q("[data-m-copy]").map((c) => c.querySelectorAll("[data-m-line]"));
    const nums = q("[data-m-num]");
    const bar = q("[data-m-bar]")[0];
    const count = q("[data-m-count]")[0];
    const glow = q("[data-m-glow]")[0];
    const n = cards.length;
    const HOLD = 0.35, MOVE = 1, SEG = HOLD + MOVE;

    // y: 0 drops the inline no-JS offset (GSAP would otherwise keep it as pixels underneath yPercent).
    gsap.set(cards, { transformOrigin: "50% 0%", force3D: true, x: 0, y: 0 });
    const below = () => window.innerHeight; // waiting cards park a full screen down, out of view on any phone
    gsap.set(cards.slice(1), { y: below, scale: 1.04, autoAlpha: 1 });
    gsap.set(inners, { scale: 1.18, yPercent: -4, force3D: true });
    gsap.set(inners.slice(1), { yPercent: 10 });
    gsap.set(dims, { opacity: 0 });
    copies.slice(1).forEach((lines) => gsap.set(lines, { autoAlpha: 0, y: 26 }));
    gsap.set(nums.slice(1), { autoAlpha: 0, yPercent: 30 });

    // Entry: the first card grows out of the dark as the stack scrolls up into place. It animates wrappers only,
    // so no element is owned by two timelines (the pinned one drives the cards, copies and numbers themselves).
    gsap.timeline({ scrollTrigger: { trigger: pin, start: "top bottom", end: "top top", scrub: 0.5 } })
      .fromTo(q("[data-m-enter]"), { scale: 0.78, yPercent: 14, autoAlpha: 0.25 }, { scale: 1, yPercent: 0, autoAlpha: 1, ease: "power2.out" }, 0)
      .fromTo(q("[data-m-copybox]"), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, ease: "power2.out" }, 0.35)
      .fromTo(q("[data-m-nums]"), { autoAlpha: 0, yPercent: 20 }, { autoAlpha: 1, yPercent: 0 }, 0.2)
      .fromTo(glow, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1 }, 0);

    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: () => {
        const i = gsap.utils.clamp(0, n - 1, Math.floor((tl.time() - HOLD - MOVE / 2) / SEG) + 1);
        if (String(i) !== el.dataset.mActive) {
          el.dataset.mActive = String(i);
          if (count) count.textContent = String(i + 1).padStart(2, "0");
          setActive(i);
          setFurthestM((f) => Math.max(f, i));
        }
      },
      scrollTrigger: { trigger: pin, start: "top top", end: `+=${(n - 1) * 95 + 45}%`, pin: true, scrub: 0.5, anticipatePin: 1 },
    });

    // Every element starts from the state set above and gets only sequential .to() tweens inside this one
    // timeline, so GSAP renders them in order and any scroll position (including a jump) shows the same stack.
    for (let i = 1; i < n; i++) {
      const at = (i - 1) * SEG + HOLD;
      tl.to(cards[i], { y: 0, scale: 1, duration: MOVE }, at)
        .to(inners[i], { yPercent: -4, duration: MOVE + HOLD, ease: "none" }, at)
        .to(cards[i - 1], { yPercent: -7, scale: 0.9, duration: MOVE }, at)
        .to(inners[i - 1], { yPercent: -8, duration: MOVE, ease: "none" }, at)
        .to(dims[i - 1], { opacity: 0.6, duration: MOVE }, at)
        .to(copies[i - 1], { autoAlpha: 0, y: -22, duration: 0.35, ease: "power1.in" }, at)
        .to(copies[i], { autoAlpha: 1, y: 0, stagger: 0.08, duration: 0.4, ease: "power2.out" }, at + MOVE * 0.62)
        .to(nums[i - 1], { autoAlpha: 0, yPercent: -30, duration: 0.5 }, at)
        .to(nums[i], { autoAlpha: 1, yPercent: 0, duration: 0.5 }, at + MOVE * 0.45)
        .to(glow, { xPercent: i % 2 ? 18 : -18, duration: MOVE, ease: "sine.inOut" }, at);
      if (i >= 2) tl.to(cards[i - 2], { yPercent: -13, scale: 0.8, autoAlpha: 0, duration: MOVE }, at);
    }
    tl.fromTo(bar, { scaleX: 1 / n }, { scaleX: 1, duration: (n - 1) * SEG, ease: "none" }, 0);
    // Exit: hold the last stage briefly, then the whole stack settles back as the next section arrives.
    tl.to(stack, { scale: 0.94, yPercent: -3, duration: 0.45, ease: "sine.in" }, (n - 1) * SEG);

    // Clips: fetch the first two a screen early; play only while the stack is on screen.
    const syncPlayback = () => {
      const a = Number(el.dataset.mActive ?? 0);
      mVideos.current.forEach((v, i) => { if (!v) return; if (running.current && i === a) v.play().catch(() => {}); else v.pause(); });
    };
    const watch = ScrollTrigger.create({
      trigger: pin, start: "top bottom+=50%", end: () => (tl.scrollTrigger?.end ?? 0) + window.innerHeight,
      onEnter: () => setFurthestM((f) => Math.max(f, 0)),
      onToggle: (self) => { running.current = self.isActive; syncPlayback(); },
    });

    // A slow float on the active stack (independent of scroll); runs only while the stack is on screen.
    const bob = gsap.to(float, { y: -7, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1, paused: true });
    const bobWatch = ScrollTrigger.create({ trigger: pin, start: "top bottom", end: () => (tl.scrollTrigger?.end ?? 0) + window.innerHeight, onToggle: (s) => (s.isActive ? bob.play() : bob.pause()) });

    return () => {
      watch.kill(); bobWatch.kill(); bob.kill();
      mVideos.current.forEach((v) => v?.pause());
      running.current = false;
      delete el.dataset.mActive;
    };
  };

  useSectionMotion(root, ({ desktop, motion }, el) => {
    if (!motion) return;
    if (!desktop) return stackMotion(el);
    mode.current = "d";
    const q = gsap.utils.selector(el);
    const panels = q("[data-panel]");
    const copies = q("[data-copy]");
    const bars = q("[data-progress]");
    gsap.set(bars, { scaleX: 0 });
    gsap.set(panels.slice(1), { clipPath: "inset(100% 0% 0% 0%)" });
    gsap.set(copies.slice(1), { autoAlpha: 0, x: () => window.innerWidth * 0.12, y: 30, rotation: 0 });

    const tl = gsap.timeline({
      defaults: { ease: "sine.inOut" },
      scrollTrigger: {
        trigger: q("[data-pin]")[0], start: "top top", end: `+=${STAGES.length * 130}%`, pin: true, scrub: 0.6, invalidateOnRefresh: true,
        onToggle: (self) => {
          running.current = self.isActive;
          videos.current.forEach((v, i) => { if (!v) return; if (self.isActive && i === Number(el.dataset.active ?? 0)) v.play().catch(() => {}); else v.pause(); });
        },
        onUpdate: (self) => {
          bars.forEach((bar, b) => gsap.set(bar, { scaleX: gsap.utils.clamp(0, 1, self.progress * STAGES.length - b) }));
          const i = Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length * 0.999));
          if (String(i) !== el.dataset.active) { el.dataset.active = String(i); setActive(i); setFurthest((f) => Math.max(f, i)); }
        },
      },
    });
    // Start fetching the first two clips a screen before the pinned player arrives.
    gsap.timeline({ scrollTrigger: { trigger: q("[data-pin]")[0], start: "top bottom+=50%", once: true, onEnter: () => setFurthest((f) => Math.max(f, 0)) } });
    tl.addLabel("s0");
    for (let i = 1; i < STAGES.length; i++) {
      tl.to(copies[i - 1], { autoAlpha: 0, x: () => -window.innerWidth * 0.12, y: -30, rotation: 0, duration: 0.5 }, `s${i - 1}+=0.6`)
        .to(panels[i], { clipPath: "inset(0% 0% 0% 0%)", duration: 1 }, `s${i - 1}+=0.6`)
        .fromTo(panels[i - 1], { scale: 1 }, { scale: 0.92, duration: 1 }, "<")
        .to(copies[i], { autoAlpha: 1, x: 0, y: 0, rotation: 0, duration: 0.6 }, "<0.4")
        .addLabel(`s${i}`);
    }
    tl.to({}, { duration: 0.6 });
  });

  return (
    <section ref={root} id="how-it-works" aria-labelledby="process-title" className="relative bg-coal">
      <div className="container-page pt-20 md:pt-28 lg:pt-32">
        <p data-fx="eyebrow" className="cine-eyebrow">04 — How it works</p>
        <h2 id="process-title" data-fx="scatter" className="cine-display mt-4 max-w-[14ch] text-[clamp(2rem,4.6vw,4.5rem)] text-white">
          From placement to <span className="text-gold-soft">perfect sealing.</span>
        </h2>
        <p data-fx="words" className="mt-5 max-w-[520px] text-[15px] leading-7 text-silver-dim">
          Four steps, shown in the manufacturer’s own demonstration footage.
        </p>
      </div>

      {/* Desktop: pinned, one stage at a time */}
      <div data-pin className="relative hidden h-[100svh] lg:motion-safe:block">
        <div className="container-page grid h-full grid-cols-[1fr_minmax(0,460px)] items-center gap-16 xl:grid-cols-[1fr_minmax(0,500px)]">
          <div className="relative h-[52svh]">
            {STAGES.map((s) => (
              <div key={s.n} data-copy className="absolute inset-0 flex flex-col justify-center">
                <p aria-hidden="true" className="cine-display text-[clamp(8rem,16vw,15rem)] leading-none text-gold">{s.n}</p>
                <p className="cine-eyebrow -mt-2">Stage {s.n}</p>
                <h3 className="cine-display mt-3 text-[clamp(1.9rem,3.2vw,3rem)] text-white">{s.title}</h3>
                <p className="mt-4 max-w-[420px] text-[16px] leading-7 text-silver">{s.copy}</p>
              </div>
            ))}
            <ol className="absolute bottom-0 left-0 flex w-full max-w-[480px] gap-3" aria-label="Progress">
              {STAGES.map((s, i) => (
                <li key={s.n} className={`flex-1 text-[11px] tracking-[0.2em] uppercase transition-colors ${i === active ? "text-white" : "text-silver-dim"}`}>
                  <span className="mb-2 block h-px overflow-hidden bg-white/15"><span data-progress className="block h-full origin-left bg-gold" /></span>
                  {s.n}
                </li>
              ))}
            </ol>
          </div>
          <div className="relative aspect-[9/16] max-h-[84svh] w-full justify-self-end overflow-hidden bg-coal-800">
            {STAGES.map((s, i) => (
              <div key={s.n} data-panel className="absolute inset-0 overflow-hidden will-change-transform">
                <video ref={(v) => { videos.current[i] = v; }} className="h-full w-full object-cover"
                  poster={poster(s.video)} src={i <= furthest + 1 ? src(s.video) : undefined} preload={i <= furthest + 1 ? "auto" : "none"}
                  muted playsInline loop aria-label={`Demonstration: ${s.title}`} disablePictureInPicture
                  onLoadedData={(e) => { if (i === active && running.current) e.currentTarget.play().catch(() => {}); }} />
              </div>
            ))}
            <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.65)]" />
            <p className="absolute bottom-4 left-4 flex items-center gap-2 bg-coal/70 px-2.5 py-1.5 text-[10px] tracking-[0.25em] text-silver uppercase backdrop-blur-sm">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500 motion-reduce:animate-none" />Actual demonstration footage
            </p>
          </div>
        </div>
      </div>

      {/* Mobile & tablet: a pinned stack of overlapping cards; scrolling brings each clip forward in turn */}
      <div data-m-pin className="relative hidden h-[100svh] overflow-hidden motion-safe:block lg:motion-safe:hidden">
        <div data-m-glow aria-hidden="true" className="pointer-events-none absolute top-[30%] left-1/2 h-[70vw] w-[70vw] max-w-[560px] max-h-[560px] -translate-x-1/2 rounded-full bg-gold/12 blur-[80px]" />
        <div data-m-nums aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[6svh]">
          {STAGES.map((s, i) => (
            <p key={s.n} data-m-num style={i ? { opacity: 0 } : undefined}
              className="absolute inset-x-0 text-center font-heading text-[46vw] leading-none font-bold text-transparent [-webkit-text-stroke:1px_color-mix(in_srgb,var(--color-silver)_15%,transparent)] md:text-[30vw]">{s.n}</p>
          ))}
        </div>

        <div className="relative flex h-full flex-col items-center justify-center gap-[3svh] px-5 pt-[max(7svh,80px)] pb-[4svh]">
          <div className="relative z-10 mb-[3svh] flex w-[min(84vw,calc(54svh*0.8),460px)] items-center gap-3 text-[11px] tracking-[0.25em] text-silver-dim uppercase">
            <span className="tabular-nums text-gold-soft"><span data-m-count>01</span> / {String(STAGES.length).padStart(2, "0")}</span>
            <span className="h-px flex-1 overflow-hidden bg-white/15"><span data-m-bar className="block h-full origin-left scale-x-[0.25] bg-gold" /></span>
          </div>

          <div data-m-float className="will-change-transform">
            <div data-m-enter className="origin-top">
            <div data-m-stack className="relative aspect-[4/5] w-[min(84vw,calc(54svh*0.8),460px)]">
              {STAGES.map((s, i) => (
                <div key={s.n} data-m-card style={{ zIndex: i + 1, ...(i ? { transform: "translate3d(0,100svh,0)" } : {}) }}
                  className="absolute inset-0 overflow-hidden rounded-[4px] bg-coal-800 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] light:shadow-[0_28px_60px_-22px_rgba(21,23,26,0.45)] will-change-transform">
                  <div data-m-inner className="absolute inset-0">
                    <video ref={(v) => { mVideos.current[i] = v; }} className="h-full w-full object-cover"
                      poster={poster(s.video)} src={i <= furthestM + 1 ? src(s.video) : undefined} preload={i <= furthestM + 1 ? "auto" : "none"}
                      muted playsInline loop aria-label={`Demonstration: ${s.title}`} disablePictureInPicture
                      onLoadedData={(e) => { if (mode.current === "m" && i === active && running.current) e.currentTarget.play().catch(() => {}); }} />
                  </div>
                  <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_80px_rgba(0,0,0,0.55)]" />
                  <div data-m-dim className="pointer-events-none absolute inset-0 bg-coal opacity-0" />
                  <span className="absolute top-3 left-3 bg-coal/75 px-2 py-1 tabular-nums text-[11px] tracking-widest text-gold-soft">{s.n}</span>
                </div>
              ))}
            </div>
            </div>
          </div>

          <div data-m-copybox className="relative z-10 h-[max(150px,20svh)] w-[min(86vw,520px)]">
            {STAGES.map((s, i) => (
              <div key={s.n} data-m-copy className="absolute inset-x-0 top-0 text-center" aria-hidden={i !== active}>
                <p data-m-line style={i ? { opacity: 0 } : undefined} className="cine-eyebrow">Stage {s.n}</p>
                <h3 data-m-line style={i ? { opacity: 0 } : undefined} className="cine-display mt-2 text-[clamp(1.6rem,6.4vw,2.4rem)] text-white">{s.title}</h3>
                <p data-m-line style={i ? { opacity: 0 } : undefined} className="mx-auto mt-2 max-w-[440px] text-[14px] leading-6 text-silver">{s.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reduced motion: a plain list, posters only */}
      <ol className="container-page grid gap-12 py-14 motion-safe:hidden sm:grid-cols-2 sm:gap-x-6">
        {STAGES.map((s) => (
          <li key={s.n}>
            <div className="relative aspect-[4/5] overflow-hidden bg-coal-800">
              <LazyVideo src={src(s.video)} poster={poster(s.video)} label={`Demonstration: ${s.title}`} className="h-full w-full object-cover" />
              <span className="absolute top-3 left-3 bg-coal/75 px-2 py-1 tabular-nums text-[11px] tracking-widest text-gold-soft">{s.n}</span>
            </div>
            <h3 className="cine-display mt-5 text-[28px] text-white">{s.title}</h3>
            <p className="mt-2 text-[15px] leading-7 text-silver">{s.copy}</p>
          </li>
        ))}
      </ol>
      <p className="container-page pt-2 pb-6 text-[11px] tracking-[0.2em] text-silver-dim uppercase lg:motion-safe:hidden">Clips from the manufacturer’s demonstration footage</p>
    </section>
  );
}
