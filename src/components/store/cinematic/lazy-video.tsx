"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  poster: string;
  className?: string;
  label: string;
  /** Loop while visible (default) or play once and hold the last frame. */
  loop?: boolean;
  /** Start loading this far before the video scrolls into view. */
  rootMargin?: string;
};

/**
 * A muted inline video that loads nothing until it nears the viewport, plays only while visible and pauses
 * when it leaves, so at most a couple of videos decode at once. Reduced motion: the poster image only.
 */
export function LazyVideo({ src, poster, className = "", label, loop = true, rootMargin = "300px 0px" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const inView = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(rm.matches);
    sync();
    rm.addEventListener("change", sync);
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setArmed(true); near.disconnect(); } }, { rootMargin });
    const visible = new IntersectionObserver(([e]) => {
      inView.current = e.isIntersecting;
      if (rm.matches || !el.currentSrc) return;
      if (e.isIntersecting) el.play().catch(() => {}); else el.pause();
    }, { threshold: 0.25 });
    near.observe(el);
    visible.observe(el);
    return () => { near.disconnect(); visible.disconnect(); rm.removeEventListener("change", sync); };
  }, [rootMargin]);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      src={armed && !reduced ? src : undefined}
      muted
      playsInline
      loop={loop}
      preload={armed ? "auto" : "none"}
      aria-label={label}
      disablePictureInPicture
      onLoadedData={(e) => { if (inView.current) e.currentTarget.play().catch(() => {}); }}
    />
  );
}
