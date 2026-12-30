import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CartIcon, ChatIcon, DropIcon, LayersIcon, ShieldIcon, SparkIcon, TruckIcon } from "../icons";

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

/* ───────────────────────── USP strip ───────────────────────── */

const USPS = [
  { Icon: TruckIcon, title: "Worldwide Delivery", copy: "The charge is shown at checkout" },
  { Icon: ShieldIcon, title: "Cash on Delivery", copy: "Pay when your order arrives" },
  { Icon: DropIcon, title: "Durable Quality", copy: "Built for production use" },
  { Icon: ChatIcon, title: "Dedicated Support", copy: "Our team is here to help" },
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

/* ───────────────────────── Custom order split ───────────────────────── */

export const WHY_CHOOSE = [
  { Icon: SparkIcon, title: "Custom Orders", text: "Printing, colours and sizes made to your requirements." },
  { Icon: LayersIcon, title: "Bulk Pricing", text: "Clear quantity-based tiers, so the more you order the less you pay per unit." },
  { Icon: ShieldIcon, title: "Quality Materials", text: "Food-grade and recyclable options, with consistent quality batch to batch." },
  { Icon: CartIcon, title: "Affordable Pricing", text: "Wholesale rates and low minimum order quantities that make sense." },
  { Icon: TruckIcon, title: "Reliable Supply", text: "Planned lead times and secure packaging, so your production never waits." },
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
