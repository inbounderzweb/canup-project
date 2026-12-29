"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toggleWishlist } from "@/app/actions/customer/account";
import { useCart } from "./cart-context";

type Saved = { signedIn: boolean; items?: { productId: string; variantId: string | null }[] };
let inflight: Promise<Saved> | null = null;
/** One request answers every heart on the page (a shop grid shows a dozen). */
const loadWishlist = () => (inflight ??= fetch("/api/account/wishlist", { cache: "no-store" }).then((r) => r.json() as Promise<Saved>).finally(() => { window.setTimeout(() => { inflight = null; }, 1000); }));

const DEFAULT_CLASS = "grid h-12 w-12 shrink-0 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-navy disabled:opacity-60";

/** Heart for one product. With `variantId`, it saves that size, and it shows filled only when that size is the one saved. */
export function WishlistButton({ productId, variantId, className = DEFAULT_CLASS }: { productId: string; variantId?: string | null; className?: string }) {
  const router = useRouter(); const path = usePathname(); const { notify } = useCart();
  // undefined = not in the wishlist; null = saved without a size (older entries); string = the saved size.
  const [saved, setSaved] = useState<string | null | undefined>(undefined); const [signedIn, setSignedIn] = useState<boolean | null>(null); const [pending, start] = useTransition();
  useEffect(() => {
    let live = true;
    loadWishlist().then((j) => {
      if (live) { setSignedIn(j.signedIn); setSaved(j.items?.find((i) => i.productId === productId)?.variantId); }
    }).catch(() => {});
    return () => { live = false; };
  }, [productId]);
  const on = saved !== undefined && (!variantId || saved === null || saved === variantId);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? "Remove from wishlist" : "Add to wishlist"} disabled={pending}
      onClick={() => {
        if (signedIn === false) return router.push(`/login?next=${encodeURIComponent(path)}`);
        const before = saved, next = !on;
        setSaved(next ? variantId ?? null : undefined);
        start(async () => {
          const r = await toggleWishlist(productId, next, next ? variantId : undefined);
          if (!r.ok) { setSaved(before); notify(r.error, "error"); } else notify(next ? (before !== undefined ? "Wishlist updated to this size" : "Saved to wishlist") : "Removed from wishlist");
        });
      }}
      className={className}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? "#c0392b" : "none"} stroke={on ? "#c0392b" : "currentColor"} strokeWidth="2" aria-hidden><path d="M12 21s-7-4.6-9.3-9A5.4 5.4 0 0 1 12 6.3 5.4 5.4 0 0 1 21.3 12C19 16.4 12 21 12 21z" /></svg>
    </button>
  );
}
