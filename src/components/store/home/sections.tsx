import Image, { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import StoreImage from "@/components/store/store-image";
import { ArrowRight, ArrowUpRight, ChatIcon, DropIcon, InstagramIcon, ShieldIcon, TruckIcon } from "../icons";
import { FREE_DELIVERY_ABOVE, SITE_ASSETS as S, SOCIAL, WHATSAPP_URL } from "../site-config";
import { HeroSlider, type HeroSlide } from "./hero-slider";

/* ───────────────────────── Shared ───────────────────────── */

export function SectionHeading({ eyebrow, title, action, center = false }: { eyebrow?: string; title: string; action?: ReactNode; center?: boolean }) {
  return (
    <div className={`reveal mb-6 flex gap-4 md:mb-8 ${center ? "flex-col items-center text-center" : "items-end justify-between"}`}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-1.5 font-heading text-[30px] leading-none font-bold text-heading md:text-[40px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export const ViewAll = ({ href, label = "View all" }: { href: string; label?: string }) => (
  <Link href={href} className="link-underline shrink-0 text-[14px] md:text-[15px]">{label}<ArrowRight className="h-4 w-4" /></Link>
);

/* ───────────────────────── Hero ───────────────────────── */

const HERO = [
  { eyebrow: "Wholesale cans for business", line1: "Cans in bulk,", line2: "priced right.", copy: "Aluminium, tin, beverage and custom cans with transparent quantity-based pricing and low minimum orders.", cta: { label: "Explore all cans", href: "/shop" }, secondary: { label: "Shop best sellers", href: "/shop?cat=featured" }, note: "Consistent quality. Reliable bulk supply.", desk: "bannerDesk1.webp", mob: "bannerMob1.webp", mobilePosition: "50% 50%" },
  { eyebrow: "Made for every mood", line1: "Awaken", line2: "your senses.", copy: "Experience luxurious aromas designed to inspire every moment, for everyday wear and special occasions.", cta: { label: "Shop women’s", href: "/shop?cat=womens" }, secondary: { label: "Shop men’s", href: "/shop?cat=mens" }, note: "30 ml, 50 ml and 100 ml sizes.", desk: "bannerDesk2.webp", mob: "bannerMob2.webp", mobilePosition: "50% 50%" },
  { eyebrow: "Custom cans", line1: "Your brand,", line2: "your can.", copy: "Custom printing, colours and sizes for your product, made to your specification.", cta: { label: "Request a custom order", href: "/contact" }, secondary: { label: "About Canup", href: "/about" }, note: "Made to your specification.", desk: "bannerDesk3.webp", mob: "bannerDesk3.webp", mobilePosition: "78% 50%" },
];

export function Hero() {
  const slides: HeroSlide[] = HERO.map((h) => {
    const alt = `${h.line1} ${h.line2}`.replace(/\.$/, "");
    const { props: { srcSet: desktop } } = getImageProps({ src: `${S}/${h.desk}`, alt, width: 1920, height: 891, sizes: "100vw", quality: 75 });
    const { props: { srcSet: mobile, src, width, height } } = getImageProps({ src: `${S}/${h.mob}`, alt, width: 828, height: 1035, sizes: "100vw", quality: 70 });
    return { ...h, image: { desktop: desktop ?? "", mobile: mobile ?? "", src, alt, width: Number(width), height: Number(height), mobilePosition: h.mobilePosition } };
  });
  return <HeroSlider slides={slides} />;
}

/* ───────────────────────── USP strip ───────────────────────── */

const USPS = [
  { Icon: TruckIcon, title: "Free Delivery", copy: `On orders over ${FREE_DELIVERY_ABOVE}` },
  { Icon: ShieldIcon, title: "Secure Payment", copy: "Cards, protected checkout" },
  { Icon: DropIcon, title: "Durable Quality", copy: "Built for production use" },
  { Icon: ChatIcon, title: "Dedicated Support", copy: "Chat with us on WhatsApp" },
];
export function UspStrip() {
  return (
    <section aria-label="Why shop with us" className="bg-surface">
      <ul className="container-page grid grid-cols-2 gap-y-6 py-7 md:py-9 lg:grid-cols-4">
        {USPS.map(({ Icon, title, copy }, i) => (
          <li key={title} className={`reveal flex items-center gap-3 border-line-strong/70 px-2 md:gap-4 md:px-6 lg:justify-center ${i % 2 ? "border-l" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
            <Icon className="h-9 w-9 shrink-0 text-navy md:h-11 md:w-11" strokeWidth={1.3} />
            <div className="min-w-0">
              <p className="font-heading text-[17px] leading-tight font-bold text-heading md:text-[21px]">{title}</p>
              <p className="text-[13px] leading-snug text-body md:text-[15px]">{copy}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Shop by category ───────────────────────── */

export type CategoryTile = { title: string; copy: string; href: string; image: string | null };

export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  if (tiles.length < 2) return null; // an empty catalogue would leave a lone "custom" tile
  return (
    <section className="container-page py-10 md:py-20">
      <SectionHeading eyebrow="Find your can" title="Shop by Category" action={<ViewAll href="/shop" label="All products" />} />
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 lg:grid-cols-5">
        {tiles.map((t) => (
          <li key={t.href} className="w-[62%] shrink-0 snap-start sm:w-[40%] md:w-auto">
            <Link href={t.href} className="group block overflow-hidden rounded-[10px]">
              <div className="relative aspect-[4/3.6] overflow-hidden bg-surface">
                {t.image && <StoreImage src={t.image} alt="" fill sizes="(min-width:1024px) 18vw, (min-width:768px) 30vw, 62vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
              </div>
              <div className="flex items-end justify-between gap-2 bg-accent px-4 py-3.5 text-white">
                <div className="min-w-0">
                  <p className="truncate font-heading text-[19px] leading-tight font-bold">{t.title}</p>
                  <p className="truncate text-[14px] text-white/90">{t.copy}</p>
                </div>
                <ArrowUpRight className="mb-0.5 h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Promo tiles ("Begin with what you need") ───────────────────────── */

const PROMOS = [
  { eyebrow: "For her", title: "Women’s collection", copy: "Soft florals, warm vanillas and bright citrus.", href: "/shop?cat=womens", cta: "Shop women’s", img: `${S}/canup_banner1.png`, pos: "28% 50%" },
  { eyebrow: "For him", title: "Men’s collection", copy: "Fresh aquatics, spice and deep woody notes.", href: "/shop?cat=mens", cta: "Shop men’s", img: `${S}/canup_banner2.png`, pos: "22% 50%" },
];
export function PromoTiles() {
  return (
    <section className="container-page py-10 md:py-20">
      <SectionHeading eyebrow="Shop the collections" title="Begin With What You Love" action={<ViewAll href="/shop" label="All collections" />} />
      <div className="grid gap-4 md:grid-cols-3 md:gap-5">
        {PROMOS.map((p) => (
          <Link key={p.href} href={p.href} className="group relative block aspect-[4/3] overflow-hidden rounded-[10px] md:aspect-auto md:min-h-[440px]">
            <Image src={p.img} alt="" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" style={{ objectPosition: p.pos }} />
            <div className="absolute inset-0 bg-linear-to-t from-navy/85 via-navy/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-7">
              <p className="text-[12px] font-bold tracking-[0.2em] text-accent uppercase">{p.eyebrow}</p>
              <h3 className="mt-1.5 font-heading text-[28px] leading-tight font-bold">{p.title}</h3>
              <p className="mt-1 text-[14px] text-snow/85">{p.copy}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold">{p.cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
            </div>
          </Link>
        ))}
        <Link href="/contact" className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[10px] bg-accent p-6 text-snow md:min-h-[440px] md:p-7">
          <span className="absolute top-4 right-6 font-heading text-[110px] leading-none font-extrabold text-snow/40 md:text-[140px]" aria-hidden="true">03</span>
          <p className="text-[12px] font-bold tracking-[0.2em] uppercase">Made for you</p>
          <h3 className="mt-1.5 font-heading text-[28px] leading-tight font-bold">Custom cans</h3>
          <p className="mt-1 text-[14px] text-snow/90">Tell us what you need. We’ll make cans to your specification.</p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold">Start yours<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
        </Link>
      </div>
    </section>
  );
}

/* ───────────────────────── Special offers ───────────────────────── */

const DEALS = [
  { img: `${S}/canup_banner4.png`, tag: "30 ml", title: "Buy 4, get 1 free", blurb: "Buy four 30 ml bottles and get one more free." },
  { img: `${S}/canup_banner2.png`, tag: "50 ml", title: "Buy 3, get 1 free", blurb: "Buy three 50 ml bottles and get one more free." },
  { img: `${S}/canup_banner3.png`, tag: "100 ml", title: "Buy 2, get 1 free", blurb: "Buy two 100 ml bottles and get one more free." },
];
export function SpecialDeals() {
  return (
    <section className="container-page py-10 md:py-20">
      <SectionHeading eyebrow="Limited-time offers" title="Deals of the Season" action={<ViewAll href="/shop" label="Shop the offer" />} />
      <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
        {DEALS.map((d) => (
          <li key={d.img}>
            <Link href="/shop" className="group grid grid-cols-[112px_1fr] items-center gap-4 rounded-[10px] border border-accent/60 bg-white p-3 transition-shadow hover:shadow-[0_10px_30px_rgba(34,34,34,0.08)] md:grid-cols-1 md:p-4">
              <div className="relative aspect-square overflow-hidden rounded-md bg-surface md:aspect-[16/9]">
                <Image src={d.img} alt="" fill sizes="(min-width:768px) 30vw, 112px" className="object-cover object-[30%_50%] transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute top-2 left-2 rounded-full bg-accent px-2.5 py-1 text-[11px] leading-none font-bold text-snow">{d.tag}</span>
              </div>
              <div>
                <h3 className="font-heading text-[22px] leading-tight font-bold text-heading md:text-[26px]">{d.title}</h3>
                <p className="mt-1 text-[14px] text-body">{d.blurb}</p>
                <span className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-bold text-navy uppercase">Shop now<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Custom order split ───────────────────────── */

export const WHY_CHOOSE = [
  { icon: `${S}/ch1.svg`, title: "Custom Orders", text: "Printing, colours and sizes made to your requirements." },
  { icon: `${S}/ch2.svg`, title: "Bulk Pricing", text: "Clear quantity-based tiers, so the more you order the less you pay per unit." },
  { icon: `${S}/ch3.svg`, title: "Quality Materials", text: "Food-grade and recyclable options, with consistent quality batch to batch." },
  { icon: `${S}/why-affordable-pricing.png`, title: "Affordable Pricing", text: "Wholesale rates and low minimum order quantities that make sense." },
  { icon: `${S}/ch5.svg`, title: "Reliable Supply", text: "Planned lead times and secure packaging, so your production never waits." },
];

export function CustomOrder() {
  return (
    <section className="container-page py-10 md:py-20">
      <div className="grid overflow-hidden rounded-[10px] bg-accent lg:grid-cols-[0.43fr_0.57fr]">
        <div className="order-2 p-7 text-snow sm:p-10 lg:order-1 lg:p-16">
          <p className="text-[12px] font-bold tracking-[0.2em] uppercase">Custom cans</p>
          <h2 className="mt-3 font-heading text-[34px] leading-[1.05] font-bold md:text-[44px]">Create Your Own<br />Custom Can</h2>
          <p className="mt-5 max-w-[440px] text-[15px] leading-7 text-snow/90">
            We work with your artwork, colours and size requirements to produce cans that carry your brand.
          </p>
          <ol className="mt-7 border-t border-snow/25">
            {WHY_CHOOSE.slice(0, 3).map((w, i) => (
              <li key={w.title} className="flex items-center gap-4 border-b border-snow/25 py-4 text-[16px] font-bold md:gap-6">
                <span className="w-7 shrink-0 text-[13px] font-semibold text-snow/80">0{i + 1}</span>{w.title}
              </li>
            ))}
          </ol>
          <Link href="/contact" className="btn btn-navy mt-8 w-full sm:w-auto">Start your custom order</Link>
        </div>
        <div className="relative order-1 aspect-[16/11] lg:order-2 lg:aspect-auto lg:min-h-[560px]">
          <Image src="/images/machine/machine-studio.jpg" alt="The Canup can-sealing machine" fill sizes="(min-width:1024px) 57vw, 100vw" className="object-cover" />
          <figure className="absolute right-4 bottom-4 hidden max-w-[380px] bg-navy p-5 text-white sm:block md:right-8 md:bottom-8">
            <blockquote className="font-heading text-[20px] leading-snug font-bold italic md:text-[24px]">“Your product deserves the right can. We’re here to help you find it.”</blockquote>
            <figcaption className="mt-2 text-[11px] font-bold tracking-[0.2em] text-white/70 uppercase">The Canup team</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Testimonials ───────────────────────── */

const TESTIMONIALS = [
  { name: "Arjun Menon", text: "Canup’s bulk pricing is clear and fair, and the cans arrive exactly to specification. Reordering is simple and delivery has always been on time." },
  { name: "Rahul Nair", text: "The quality of Canup cans is consistent across batches. The custom printing came out exactly as we briefed, and the team was responsive throughout." },
  { name: "Meera Thomas", text: "We moved our packaging supply to Canup and haven’t looked back. Tiered pricing makes planning easy and the minimum order suits a growing business." },
];
export function Testimonials() {
  return (
    <section className="bg-surface py-10 md:py-20">
      <div className="container-page">
        <SectionHeading eyebrow="Customer stories" title="Trusted by Vendors" />
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
          {TESTIMONIALS.map((t) => (
            <li key={t.name} className="w-[85%] shrink-0 snap-start md:w-auto">
              <figure className="flex h-full flex-col bg-white p-7 md:p-8">
                <span className="font-heading text-[56px] leading-[0.6] font-extrabold text-accent" aria-hidden="true">“</span>
                <blockquote className="mt-4 flex-1 text-[15px] leading-7 text-body italic">{t.text}</blockquote>
                <figcaption className="mt-6 border-t border-line pt-4">
                  <p className="font-bold text-ink">{t.name}</p>
                  <p className="text-[13px] text-muted">Canup customer</p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Instagram ───────────────────────── */

const POSTS = [
  { img: `${S}/post1.jpeg`, title: "Fresh from the line" },
  { img: `${S}/post2.jpeg`, title: "Custom print run" },
  { img: `${S}/post3.jpeg`, title: "Made to your spec" },
  { img: `${S}/post4.jpeg`, title: "Packed for dispatch" },
];
export function InstagramGrid() {
  const insta = SOCIAL.find((s) => s.icon === "instagram")!.href;
  return (
    <section className="container-page pt-10 md:pt-20">
      <SectionHeading center eyebrow="Follow along" title="Check Us Out on Instagram" />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {POSTS.map((p) => (
          <li key={p.img}>
            <a href={insta} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[4/5] overflow-hidden rounded-[10px]" aria-label={`${p.title} on Instagram`}>
              <Image src={p.img} alt={p.title} fill sizes="(min-width:768px) 24vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 grid place-items-center bg-navy/0 text-white opacity-0 transition-all group-hover:bg-navy/40 group-hover:opacity-100">
                <InstagramIcon className="h-8 w-8" />
              </span>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <a href={insta} target="_blank" rel="noopener noreferrer" className="btn btn-accent"><InstagramIcon className="h-5 w-5" />Follow on Instagram</a>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Ask our team</a>
      </div>
    </section>
  );
}
