"use client";

import type { ProductCardDTO } from "@/lib/catalogue-types";
import { useCart } from "./cart-context";
import { CartIcon } from "./icons";

/** Card-level quick add (first sellable size). The only client code a product card needs. */
export function AddToCartButton({ p, className = "", labelClassName = "" }: { p: ProductCardDTO; className?: string; labelClassName?: string }) {
  const { add, notify } = useCart();
  const v = p.variant;
  const disabled = !v || !v.inStock;
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={disabled ? `${p.name} is out of stock` : `Add ${p.name} to cart`}
      onClick={(e) => {
        e.preventDefault();
        if (!v || !v.inStock) return notify(`${p.name} is out of stock`, "error");
        add(v.id, 1, p.name);
      }}
      className={className}
    >
      <CartIcon className="h-[18px] w-[18px] shrink-0" />
      <span className={labelClassName}>{disabled ? "Sold out" : "Add to Cart"}</span>
    </button>
  );
}
