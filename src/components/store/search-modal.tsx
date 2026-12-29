"use client";

import { CloseIcon, SearchIcon } from "./icons";
import { categoryLabel } from "./site-config";
import Image from "@/components/store/store-image";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import type { ProductCardDTO } from "@/lib/catalogue-types";
import { formatMoney } from "@/lib/currency";
import { Busy } from "@/components/loading/brand-loader";

function highlight(text: string, q: string) {
  if (!q) return text;
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.split(new RegExp(`(${safe})`, "ig")).map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? <mark key={i} className="bg-accent-soft px-0.5 text-ink">{part}</mark> : <Fragment key={i}>{part}</Fragment>,
  );
}

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [fetched, setResults] = useState<ProductCardDTO[]>([]);
  const [fetchedFor, setFetchedFor] = useState(""); // query the current results belong to
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 60); }, [open]);
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 400); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    if (!debounced) return;
    const ctrl = new AbortController();
    fetch(`/api/search/suggest?q=${encodeURIComponent(debounced)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: ProductCardDTO[] }) => { setResults(d.items); setFetchedFor(debounced); setActive(0); })
      .catch((e) => { if (e?.name !== "AbortError") { setResults([]); setFetchedFor(debounced); } });
    return () => ctrl.abort();
  }, [debounced]);

  const results = debounced ? fetched : []; // derived: an empty query shows nothing without an extra state reset
  const close = () => { setQ(""); setActive(0); onClose(); };
  const pick = (p: ProductCardDTO) => { router.push(`/products/${p.slug}${p.variant ? `?variant=${p.variant.id}` : ""}`); close(); };
  const pending = Boolean(q.trim()) && (q.trim() !== debounced || fetchedFor !== debounced);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-start" role="dialog" aria-modal="true" aria-label="Search products">
      <div className="fixed inset-0 bg-black/50" onClick={close} />
      <div className="relative w-full border-t-4 border-accent bg-white shadow-xl"><div className="container-page max-w-3xl py-5 md:py-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (results.length) pick(results[active]);
            else if (q.trim()) { router.push(`/shop?q=${encodeURIComponent(q.trim())}`); close(); }
          }}
          className="flex h-14 items-center gap-3 border border-line px-4 focus-within:border-navy"
        >
          <SearchIcon className="h-6 w-6 shrink-0 text-muted" />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (!results.length) return;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const n = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
                setActive(n);
                listRef.current?.children[n]?.scrollIntoView({ block: "nearest" });
              }
            }}
            placeholder="Search cans…"
            aria-label="Search products"
            className="min-w-0 flex-1 text-[17px] caret-accent outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button type="button" onClick={close} className="-mr-2 grid h-10 w-10 shrink-0 place-items-center text-ink hover:text-accent" aria-label="Close search"><CloseIcon className="h-5 w-5" /></button>
        </form>
        <div className="mt-3 max-h-[60vh] overflow-y-auto" ref={listRef}>
          {pending && <p className="py-4 text-center text-sm text-muted"><Busy>Searching…</Busy></p>}
          {!pending && q && results.length === 0 && <p className="py-4 text-center text-sm text-muted">No matches found.</p>}
          {!pending && results.map((p, i) => (
            <button key={p.id} onClick={() => pick(p)}
              className={`flex w-full items-center gap-3 px-2 py-2.5 text-left transition-colors hover:bg-surface ${i === active ? "bg-surface" : ""}`}>
              {p.image && <Image src={(p.variant?.image ?? p.image).url} alt={p.name} width={48} height={48} className="h-14 w-14 shrink-0 rounded-md bg-surface object-cover" />}
              <div className="flex-1 overflow-hidden">
                <p className="line-clamp-1 font-heading text-[17px] leading-tight font-bold text-heading">{highlight(p.name, q)}</p>
                <p className="line-clamp-1 text-[13px] text-muted">{p.categoryName ? `${categoryLabel(p.categoryName)} · ` : ""}{p.variant ? formatMoney(p.variant.salePrice) : "—"}</p>
              </div>
            </button>
          ))}
        </div>
      </div></div>
    </div>
  );
}
