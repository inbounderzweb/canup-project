import { LOGO_MARK, LOGO_WORD } from "@/lib/logo-paths";

/**
 * Official Canup logo, traced from the vectors in the brand guidelines (standalone files: public/canup/brand).
 * Size it with the font size (1em = logo height). The wordmark takes the text colour: Thunder on light,
 * text-white on dark. Brand rules: never stroke, rotate, stretch, recolour, or add effects or gradients.
 */

/** `onRed` is the brand book's red-background variation: white mark, Thunder wordmark. */
export function Logo({ className = "", onRed = false }: { className?: string; onRed?: boolean }) {
  return (
    <svg viewBox="0 0 336.1 78.98" role="img" aria-label="Canup" className={`block h-[1em] w-auto shrink-0 text-navy select-none ${className}`}>
      <path className={onRed ? "fill-snow" : "fill-accent"} d={LOGO_MARK} />
      <path fill="currentColor" fillRule="evenodd" d={LOGO_WORD} />
    </svg>
  );
}

/** The spiral mark alone, for small square spaces. `decorative` hides it from screen readers (a backdrop, not content). */
export function LogoMark({ className = "", decorative = false }: { className?: string; decorative?: boolean }) {
  const a11y = decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Canup" };
  return <svg viewBox="0 0 67.56 78.98" {...a11y} className={`block h-[1em] w-auto shrink-0 select-none ${className}`}><path className="fill-accent" d={LOGO_MARK} /></svg>;
}
