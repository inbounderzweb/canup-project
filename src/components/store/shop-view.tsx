"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import type { ShopFacets } from "@/lib/catalogue-types";
import { SORTS, activeFilters, shopHref, type ShopSort, type ShopState } from "@/lib/shop-query";
import { CheckIcon, ChevronDown, CloseIcon, FilterIcon, SearchIcon } from "./icons";

const input = "h-11 w-full min-w-0 rounded-lg border border-line-strong bg-transparent px-3 text-[14px] text-ink outline-none placeholder:text-body focus:border-accent";
const NO_FILTERS = { min: null, max: null, stock: [], types: [], tags: [] };

type Update = (patch: Partial<ShopState>) => void;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group/f border-t border-line py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="h-5 w-5 text-body transition-transform group-open/f:rotate-180" />
      </summary>
      <div className="mt-3 space-y-1">{children}</div>
    </details>
  );
}

function Check({ label, count, checked, onChange }: { label: string; count: number; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1 text-[14px] text-body hover:text-ink">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border border-line-strong text-transparent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-snow peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"><CheckIcon className="h-3.5 w-3.5" strokeWidth={3} /></span>
      {label} ({count})
    </label>
  );
}

function Price({ view, update }: { view: ShopState; update: Update }) {
  const [min, setMin] = useState(view.min?.toString() ?? "");
  const [max, setMax] = useState(view.max?.toString() ?? "");
  const num = (v: string) => { const n = Number.parseFloat(v); return Number.isFinite(n) && n >= 0 ? n : null; };
  const apply = () => { const a = num(min), b = num(max); if (a !== view.min || b !== view.max) update({ min: a, max: b }); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="flex items-center gap-3">
      <input type="number" min={0} step="any" inputMode="decimal" placeholder="Min" aria-label="Minimum price in dollars" value={min} onChange={(e) => setMin(e.target.value)} onBlur={apply} className={input} />
      <span aria-hidden="true" className="text-body">–</span>
      <input type="number" min={0} step="any" inputMode="decimal" placeholder="Max" aria-label="Maximum price in dollars" value={max} onChange={(e) => setMax(e.target.value)} onBlur={apply} className={input} />
      <button type="submit" className="sr-only">Apply price</button>
    </form>
  );
}

function Filters({ view, facets, update }: { view: ShopState; facets: ShopFacets; update: Update }) {
  const toggle = (key: "stock" | "types" | "tags", v: string) => update({ [key]: view[key].includes(v) ? view[key].filter((x) => x !== v) : [...view[key], v] });
  return (
    <>
      <Group title="Price"><Price key={`${view.min}-${view.max}`} view={view} update={update} /></Group>
      <Group title="Availability">
        <Check label="In Stock" count={facets.inStock} checked={view.stock.includes("in")} onChange={() => toggle("stock", "in")} />
        <Check label="Out of Stock" count={facets.outOfStock} checked={view.stock.includes("out")} onChange={() => toggle("stock", "out")} />
      </Group>
      {/* These two appear once products have categories and tags (Admin → Products) */}
      {facets.types.length > 0 && <Group title="Product Type">{facets.types.map((t) => <Check key={t.value} label={t.label} count={t.count} checked={view.types.includes(t.value)} onChange={() => toggle("types", t.value)} />)}</Group>}
      {facets.tags.length > 0 && <Group title="Features">{facets.tags.map((t) => <Check key={t.value} label={t.label} count={t.count} checked={view.tags.includes(t.value)} onChange={() => toggle("tags", t.value)} />)}</Group>}
    </>
  );
}

/** Filter panel, search, sorting and the results line around the server-rendered grid (children). */
export function ShopView({ state, facets, total, noun, children }: { state: ShopState; facets: ShopFacets; total: number; noun: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [view, setView] = useOptimistic(state); // ticks respond at once; the grid follows
  const [text, setText] = useState(state.q);
  // Back/forward changes the search from outside: follow it. `sent` tells that apart from this box's own searches,
  // so a result arriving while the visitor is still typing never overwrites the text.
  const [sent, setSent] = useState(state.q);
  const [lastQ, setLastQ] = useState(state.q);
  if (lastQ !== state.q) { setLastQ(state.q); if (state.q !== sent) { setSent(state.q); setText(state.q); } }
  const [sheet, setSheet] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const update: Update = (patch) => start(() => {
    const next = { ...view, page: 1, ...patch };
    setView(next);
    router.push(shopHref(next), { scroll: false });
  });
  const search = (v: string) => { window.clearTimeout(timer.current); if (v.trim() !== view.q) { setSent(v.trim()); update({ q: v.trim() }); } };
  const n = activeFilters(view);
  const clear = () => update(NO_FILTERS);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [sheet]);

  const clearBtn = <button type="button" onClick={clear} disabled={!n} className="text-[14px] text-accent transition-opacity hover:underline disabled:opacity-50 disabled:hover:no-underline">Clear All</button>;
  const count = `${total} ${total === 1 ? noun.replace(/s$/, "") : noun}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-7">
      <aside aria-label="Filters" className="hidden self-start rounded-xl border border-line bg-surface px-5 pt-5 pb-1 lg:block">
        <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2.5 text-[20px] font-semibold text-heading"><FilterIcon className="h-5 w-5" />Filters</h2>{clearBtn}</div>
        <Filters view={view} facets={facets} update={update} />
      </aside>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <form role="search" onSubmit={(e) => { e.preventDefault(); search(text); }} className="relative w-full lg:max-w-[620px] lg:flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-body" />
            <input type="search" value={text} maxLength={60} placeholder={`Search ${noun.toLowerCase()}...`} aria-label={`Search ${noun.toLowerCase()}`}
              onChange={(e) => { const v = e.target.value; setText(v); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => search(v), 450); }}
              className="h-12 w-full rounded-lg border border-line-strong bg-surface pr-4 pl-12 text-[15px] text-ink outline-none placeholder:text-body focus:border-accent" />
          </form>
          <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface text-[15px] font-medium text-ink lg:hidden">
            <FilterIcon className="h-5 w-5" />Filters{n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-snow">{n}</span>}
          </button>
          <label className="flex flex-1 items-center gap-4 text-[15px] text-ink lg:ml-auto lg:flex-none">
            <span className="hidden whitespace-nowrap xl:inline">Sort by:</span>
            <span className="relative w-full lg:w-[200px]">
              <select aria-label="Sort by" value={view.sort} onChange={(e) => update({ sort: e.target.value as ShopSort })} className="h-12 w-full cursor-pointer appearance-none truncate rounded-lg border border-line-strong bg-surface pr-10 pl-4 text-[15px] text-ink outline-none focus:border-accent [&>option]:bg-surface">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2 text-body" />
            </span>
          </label>
        </div>

        <p role="status" className="mt-5 mb-4 text-[15px] text-body">Showing {total} <strong className="font-semibold text-ink">{count.slice(String(total).length + 1)}</strong>{state.q && <> for <strong className="font-semibold text-ink">“{state.q}”</strong></>}</p>
        <div aria-busy={pending} className={`transition-opacity duration-200 ${pending ? "opacity-50" : ""}`}>{children}</div>
      </div>

      {/* Phones and tablets: the same filters in a bottom sheet */}
      <div className={`fixed inset-0 z-[110] lg:hidden ${sheet ? "" : "pointer-events-none"}`} aria-hidden={!sheet} inert={!sheet}>
        <div onClick={() => setSheet(false)} className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${sheet ? "opacity-100" : "opacity-0"}`} />
        <div role="dialog" aria-modal="true" aria-label="Filters" className={`absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-line bg-surface transition-transform duration-300 ease-out ${sheet ? "translate-y-0" : "translate-y-full"}`}>
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="flex items-center gap-2.5 text-[20px] font-semibold text-heading"><FilterIcon className="h-5 w-5" />Filters</h2>
            <div className="flex items-center gap-3">{clearBtn}<button type="button" onClick={() => setSheet(false)} aria-label="Close filters" className="-mr-2 grid h-10 w-10 place-items-center text-ink"><CloseIcon className="h-6 w-6" /></button></div>
          </div>
          <div className="flex-1 overflow-y-auto px-5"><Filters view={view} facets={facets} update={update} /></div>
          <div className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"><button type="button" onClick={() => setSheet(false)} className="h-12 w-full rounded-lg bg-accent text-[15px] font-bold text-snow">Show {count}</button></div>
        </div>
      </div>
    </div>
  );
}
