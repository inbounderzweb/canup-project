"use client";

import Image from "@/components/store/store-image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCartView, type CartLineView } from "@/app/actions/cart";
import { useCart } from "./cart-context";
import { BagIcon, CloseIcon } from "./icons";
import { formatMoney } from "@/lib/currency";


export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lines, setQty, remove, count } = useCart();
  const [view, setView] = useState<CartLineView[] | null>(null);

  // Re-price from the server whenever the drawer is open and the cart changes.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    getCartView(lines).then((v) => alive && setView(v));
    return () => { alive = false; };
  }, [open, lines]);

  const subtotal = (view ?? []).reduce((a, l) => a + l.lineTotal, 0);
  const unavailable = (view ?? []).some((l) => !l.inStock);

  return (
    <div className={`fixed inset-0 z-[100] flex ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <div onClick={onClose} className={`fixed inset-0 bg-black/50 transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div role="dialog" aria-modal="true" aria-label="Cart"
        className={`relative ml-auto flex h-[100dvh] w-full max-w-md transform flex-col overflow-hidden bg-white shadow-xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <p className="font-heading text-[24px] font-bold text-heading">Your Cart <span className="text-[16px] font-semibold text-muted">({count})</span></p>
          <button type="button" onClick={onClose} aria-label="Close cart" className="-mr-2 grid h-10 w-10 place-items-center text-ink hover:text-accent"><CloseIcon className="h-6 w-6" /></button>
        </div>
        {open && view === null && lines.length > 0 && <div className="border-b border-line px-5 py-3 text-sm text-muted">Loading cart…</div>}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {lines.length === 0 || (view && view.length === 0) ? (
            <div className="flex flex-col items-center pt-16 text-center">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-surface text-navy"><BagIcon className="h-9 w-9" /></span>
              <p className="mt-5 font-heading text-[24px] font-bold text-heading">Your cart is empty</p>
              <p className="mt-1 text-[15px] text-body">Find the right cans for your business.</p>
              <Link href="/shop" onClick={onClose} className="btn btn-accent mt-6">Shop cans</Link>
            </div>
          ) : (
            (view ?? []).map((l) => (
              <div key={l.variantId} className="flex items-start justify-between border-b border-line pb-5">
                <div className="flex w-full items-start gap-3">
                  {l.image && (
                    <Link href={`/products/${l.productSlug}?variant=${l.variantId}`} onClick={onClose} className="product-stage w-24 shrink-0 overflow-hidden rounded-md">
                      <Image src={l.image} alt={l.name} width={192} height={192} sizes="96px" className="aspect-square w-full object-contain p-1" />
                    </Link>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div>
                      <Link href={`/products/${l.productSlug}?variant=${l.variantId}`} onClick={onClose}
                        className="line-clamp-2 font-heading text-[18px] leading-tight font-bold text-heading hover:text-accent">{l.name}</Link>
                      <span className="mt-0.5 block text-[13px] text-muted">{l.label}</span>
                    </div>
                    <span className="text-[16px] font-bold text-ink">{formatMoney(l.unitPrice)}</span>
                    {l.freeQty > 0 && (
                      <div className="bg-accent-soft p-2.5 text-[13px] text-ink" data-testid="bxgy-breakdown">
                        <p>Paid: {l.paidQty} × {formatMoney(l.unitPrice)}</p>
                        <p>Free: {l.freeQty} × {formatMoney(0)}</p>
                        <p className="font-bold">Total: {l.qty} units · {formatMoney(l.lineTotal)}</p>
                        <p className="mt-1 text-[#2e7d32]">{l.offerLabel} – You saved {formatMoney(l.saved)}!</p>
                      </div>
                    )}
                    {l.hint && <p className="text-xs text-heading">{l.offerLabel}: {l.hint}</p>}
                    {!l.inStock && <p className="text-sm font-semibold text-red-600">Out of stock</p>}
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 items-center rounded-full border border-line">
                        <button onClick={() => (l.qty > 1 ? setQty(l.variantId, l.qty - 1) : remove(l.variantId))} className="grid h-full w-9 place-items-center text-lg text-body hover:text-ink" aria-label={`Decrease ${l.name}`}>−</button>
                        <span className="min-w-8 text-center text-sm" aria-live="polite">{l.qty}</span>
                        <button onClick={() => setQty(l.variantId, l.qty + 1)} className="grid h-full w-9 place-items-center text-lg text-body hover:text-ink" aria-label={`Increase ${l.name}`}>+</button>
                      </div>
                      <button type="button" onClick={() => remove(l.variantId)} className="text-[13px] text-muted underline hover:text-ink">Remove</button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {(view?.length ?? 0) > 0 && (
          <div className="space-y-3 border-t border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-baseline justify-between text-ink"><span className="font-semibold">Subtotal</span><span className="text-[20px] font-bold">{formatMoney(subtotal)}</span></div>
            <p className="text-[13px] text-muted">Delivery charges are added at checkout.</p>
            <Link href="/checkout" onClick={onClose} aria-disabled={unavailable || !(view ?? []).length}
              className={`btn w-full ${unavailable || !(view ?? []).length ? "pointer-events-none bg-line-strong text-snow" : "btn-accent"}`}>
              Checkout
            </Link>
            {unavailable && <p className="text-center text-xs text-muted">Remove out-of-stock items to continue.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
