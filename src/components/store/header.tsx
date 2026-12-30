"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useCart } from "./cart-context";
import { SearchModal } from "./search-modal";
import { CartDrawer } from "./cart-drawer";
import { CartIcon, ChevronDown, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon, WhatsAppIcon } from "./icons";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { NAV, WHATSAPP_URL } from "./site-config";

const iconBtnBase = "relative grid h-10 w-10 place-items-center transition-colors";
const Badge = ({ n }: { n: number }) => (
  <span key={n} className="badge-pop absolute top-0.5 right-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-bold text-snow">{n > 99 ? "99+" : n}</span>
);

/** Reports the shop's ?cat= to the header. Kept in its own Suspense boundary so reading search params never
 * forces the whole layout to render on the client. */
function CatWatcher({ onChange }: { onChange: (cat: string | null) => void }) {
  const cat = useSearchParams().get("cat");
  useEffect(() => onChange(cat), [cat, onChange]);
  return null;
}

export function Header() {
  const pathname = usePathname();
  const { count, open: cartOpen, setOpen: setCartOpen } = useCart();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Close the drawer on navigation (render-time reset avoids an effect cascade).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawerOpen(false);
  }
  const [cat, setCat] = useState<string | null>(null);
  // "/shop?cat=machines" is current only on the shop showing that category; plain paths match by prefix.
  const isActive = (href: string) => {
    const [path, query] = href.split("?");
    if (path === "/") return pathname === "/";
    if (query) return pathname === path && cat === new URLSearchParams(query).get("cat");
    return pathname.startsWith(path);
  };
  const isActiveItem = (item: (typeof NAV)[number]) => isActive(item.href) || ("children" in item && item.children.some((c) => isActive(c.href)));
  // The cinematic homepage puts the header over its hero: always visible and pinned, on a soft shade at the top that
  // turns into a solid bar after the first scroll. It is drawn in the homepage palette
  // (.cine-chrome). Every page shows the dark/light switch; other pages are re-coloured through .store-skin.
  const dark = pathname === "/";
  const iconBtn = `${iconBtnBase} ${dark ? "text-white hover:text-gold-soft" : "text-ink hover:text-accent"}`;
  const accentText = dark ? "text-gold-soft" : "text-accent";
  const underline = dark ? "" : "after:absolute after:-inset-x-1 after:bottom-5 after:h-[3px] after:rounded-full after:bg-accent";

  return (
    <>
      <Suspense fallback={null}><CatWatcher onChange={setCat} /></Suspense>
      <header className={dark
        ? `cine-chrome fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,opacity] duration-500 ${scrolled ? "border-white/10 bg-coal/90 backdrop-blur-md" : "border-transparent bg-gradient-to-b from-coal/70 to-transparent"}`
        : `sticky top-0 z-50 bg-white transition-shadow duration-300 ${scrolled ? "shadow-[0_4px_20px_rgba(34,34,34,0.08)]" : "border-b border-line"}`}>
        <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 lg:h-[88px] lg:grid-cols-[auto_1fr_auto]">
          {/* Mobile: menu button, and the theme switch beside it (the right side is full) */}
          <div className="-ml-2 flex items-center lg:hidden">
            <button type="button" onClick={() => setDrawerOpen(true)} className={iconBtn} aria-label="Open menu" aria-expanded={drawerOpen}>
              <MenuIcon className="h-6 w-6" />
            </button>
            <ThemeToggle className={iconBtn} />
          </div>

          <Link href="/" aria-label="Canup home" className="justify-self-center lg:justify-self-start">
            <Logo className={`text-[28px] lg:text-[36px] ${dark ? "text-white!" : ""}`} />
          </Link>

          <nav aria-label="Main" className="hidden justify-self-center lg:block">
            <ul className={`flex items-center gap-6 whitespace-nowrap xl:gap-9 ${dark ? "text-[13px] tracking-[0.1em] text-white/85 uppercase xl:text-[14px] xl:tracking-[0.14em]" : "text-[16px] text-ink xl:text-[17px]"}`}>
              {NAV.map((item) =>
                "children" in item ? (
                  <li key={item.href} className="group relative">
                    <Link href={item.href} className={`relative flex items-center gap-1 py-8 transition-colors ${dark ? "hover:text-gold-soft" : "hover:text-accent"} ${isActiveItem(item) ? `${accentText} ${underline}` : ""}`} aria-haspopup="true">
                      {item.label}<ChevronDown className="h-4 w-4 transition-transform group-hover:rotate-180" />
                    </Link>
                    <div className="invisible absolute top-full left-1/2 w-60 -translate-x-1/2 translate-y-2 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                      <ul className="border-t-2 border-accent bg-white py-3 shadow-[0_12px_30px_rgba(34,34,34,0.12)]">
                        {item.children.map((c) => (
                          <li key={c.href}><Link href={c.href} aria-current={isActive(c.href) ? "page" : undefined} className={`block px-5 py-2 text-[15px] transition-colors hover:bg-surface hover:text-ink ${isActive(c.href) ? "font-semibold text-accent" : "text-body"}`}>{c.label}</Link></li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ) : (
                  <li key={item.href}>
                    <Link href={item.href} className={`relative py-8 transition-colors ${dark ? "hover:text-gold-soft" : "hover:text-accent"} ${isActive(item.href) ? `${accentText} ${underline}` : ""}`}>{item.label}</Link>
                  </li>
                ),
              )}
            </ul>
          </nav>

          <div className="flex items-center justify-self-end gap-0.5 sm:gap-1.5">
            <ThemeToggle className={`${iconBtn} hidden lg:grid`} />
            <button type="button" onClick={() => setSearchOpen(true)} className={iconBtn} aria-label="Search products"><SearchIcon className="h-6 w-6" /></button>
            <Link href="/account" className={`${iconBtn} hidden sm:grid`} aria-label="My account"><UserIcon className="h-6 w-6" /></Link>
            <Link href="/account/wishlist" className={`${iconBtn} hidden sm:grid`} aria-label="Wishlist"><HeartIcon className="h-6 w-6" /></Link>
            <button type="button" onClick={() => setCartOpen(true)} className={`${iconBtn} -mr-2 sm:mr-0`} aria-label={`Cart, ${count} items`}>
              <CartIcon className="h-6 w-6" />
              <Badge n={count} />
            </button>
          </div>
        </div>
      </header>

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} isActive={isActive} />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      {WHATSAPP_URL && <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
        className="wa-float float-soft fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid h-12 w-12 place-items-center rounded-full bg-[#25D366] text-snow shadow-lg transition-transform hover:scale-105 md:right-6 md:bottom-6 md:h-14 md:w-14">
        <WhatsAppIcon className="h-6 w-6 md:h-7 md:w-7" />
      </a>}
    </>
  );
}

function MobileDrawer({ open, onClose, isActive }: { open: boolean; onClose: () => void; isActive: (href: string) => boolean }) {
  const [groupOpen, setGroupOpen] = useState(true);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  const row = "flex w-full items-center justify-between border-b border-line py-4 text-[17px] font-medium";
  return (
    <div className={`fixed inset-0 z-[110] lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <div className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Menu"
        className={`absolute inset-y-0 left-0 flex w-[86%] max-w-[360px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <Logo className="text-[28px]" />
          <button type="button" onClick={onClose} className="-mr-2 grid h-10 w-10 place-items-center" aria-label="Close menu"><CloseIcon className="h-6 w-6" /></button>
        </div>
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5">
          {NAV.map((item) =>
            "children" in item ? (
              <div key={item.href}>
                <button type="button" onClick={() => setGroupOpen((v) => !v)} className={`${row} ${isActive(item.href) || item.children.some((c) => isActive(c.href)) ? "text-accent" : ""}`} aria-expanded={groupOpen}>
                  {item.label}<ChevronDown className={`h-5 w-5 transition-transform ${groupOpen ? "rotate-180" : ""}`} />
                </button>
                <div className={`grid transition-[grid-template-rows] duration-300 ${groupOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <ul className="overflow-hidden">
                    <li><Link href={item.href} onClick={onClose} className={`block border-b border-line py-3 pl-4 text-[15px] ${isActive(item.href) ? "font-semibold text-accent" : "text-body"}`}>All {item.label.toLowerCase()}</Link></li>
                    {item.children.map((c) => (
                      <li key={c.href}><Link href={c.href} onClick={onClose} className={`block border-b border-line py-3 pl-4 text-[15px] ${isActive(c.href) ? "font-semibold text-accent" : "text-body"}`}>{c.label}</Link></li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <Link key={item.href} href={item.href} onClick={onClose} className={`${row} ${isActive(item.href) ? "text-accent" : ""}`}>{item.label}</Link>
            ),
          )}
          <Link href="/account" onClick={onClose} className={row}>My account<UserIcon className="h-5 w-5" /></Link>
          <Link href="/account/wishlist" onClick={onClose} className={row}>Wishlist<HeartIcon className="h-5 w-5" /></Link>
        </nav>
        {WHATSAPP_URL ? <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-accent m-5">
          <WhatsAppIcon className="h-5 w-5" />Chat on WhatsApp
        </a> : <Link href="/contact" onClick={onClose} className="btn btn-accent m-5">Contact us</Link>}
      </aside>
    </div>
  );
}
