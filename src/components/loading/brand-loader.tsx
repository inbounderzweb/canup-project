import type { ReactNode } from "react";
import { LOGO_MARK } from "@/lib/logo-paths";

// Canup loading indicators. The brand mark is never rotated or distorted (see components/store/logo.tsx): it pulses
// gently while a ring turns around it. Animations are in globals.css (.brand-ring, .brand-mark).

function Mark({ className }: { className: string }) {
  return <svg viewBox="0 0 67.56 78.98" aria-hidden="true" className={className}><path d={LOGO_MARK} fill="currentColor" /></svg>;
}

/** Page-sized loader. */
export function BrandLoader({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-4 ${className}`}>
      <span className="relative grid h-20 w-20 place-items-center">
        <span className="brand-ring absolute inset-0 rounded-full border-[3px] border-[#f63119]/20 border-t-[#f63119]" />
        <Mark className="brand-mark h-9 w-auto text-[#f63119]" />
      </span>
      <span className="text-[12px] font-semibold tracking-[0.3em] uppercase">{label}</span>
    </div>
  );
}

/** Inside a button while it works: takes the button's text colour. */
export function Busy({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center justify-center gap-2.5">
      <span aria-hidden="true" className="relative grid h-5 w-5 shrink-0 place-items-center">
        <span className="brand-ring absolute inset-0 rounded-full border-2 border-current/25 border-t-current" />
        <Mark className="brand-mark h-2.5 w-auto" />
      </span>
      {children}
    </span>
  );
}
