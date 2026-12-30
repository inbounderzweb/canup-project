import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { ArrowRight, BagIcon, ChatIcon, ChevronDown, TruckIcon, WhatsAppIcon } from "@/components/store/icons";
import { CONSUMABLE_LINKS, WHATSAPP_URL } from "@/components/store/site-config";
import { enquiryHref } from "@/lib/enquiry";

export const metadata: Metadata = {
  title: "Support",
  description: "Help with Canup can sealing machines and consumables: setup, compatible cans, containers and leads, orders and quotations.",
  alternates: { canonical: "/support" },
};

type Channel = { title: string; text: string; href: string; cta: string; icon: ReactNode; external?: boolean; primary?: boolean };
const CHANNELS: Channel[] = [
  WHATSAPP_URL ? { title: "Chat on WhatsApp", text: "The quickest way to reach our team: send your machine model and a photo or short video of the issue.", href: WHATSAPP_URL, cta: "Start a chat", icon: <WhatsAppIcon className="h-6 w-6" />, external: true, primary: true }
    : { title: "Machine help", text: "Tell us your machine model and what is happening, and our team will guide you.", href: enquiryHref("general"), cta: "Ask our team", icon: <ChatIcon className="h-6 w-6" />, primary: true },
  { title: "Track an order", text: "See the status and delivery updates of your orders in your account.", href: "/account/orders", cta: "My orders", icon: <TruckIcon className="h-6 w-6" /> },
  { title: "General enquiry", text: "Machines, consumables, custom printing or bulk orders: tell us what you need.", href: "/contact", cta: "Send an enquiry", icon: <ChatIcon className="h-6 w-6" /> },
];

const FAQS: { q: string; a: ReactNode }[] = [
  { q: "I need help setting up or using my machine.", a: <><Link href="/contact" className="link-underline text-[14px]">Send us a message</Link> with your machine model and what is happening, and we’ll guide you through it. Many machine pages also have a video showing the machine at work, under <b>See it in action</b>.</> },
  { q: "Which cans, containers and leads work with my machine?", a: <>Each product page lists its sizes and specifications. If you’re not sure a consumable fits your machine, send us the machine model and the size you need and we’ll confirm before you order. Browse <Link href="/shop?cat=consumables" className="link-underline text-[14px]">all consumables</Link>.</> },
  { q: "How do I track my order?", a: <>Sign in and open <Link href="/account/orders" className="link-underline text-[14px]">My orders</Link> to see each order’s status and delivery updates.</> },
  { q: "Can I order in bulk or get a custom quotation?", a: <>Yes. Send a <Link href={enquiryHref("bulk")} className="link-underline text-[14px]">bulk order enquiry</Link> with the products, quantities and any custom printing or sizes, and our team will send options and prices.</> },
  { q: "Which currency are prices in?", a: <>All prices and payments are in US dollars.</> },
];

export default function SupportPage() {
  return (
    <>
      <Breadcrumb title="Support" items={[{ label: "Home", href: "/" }, { label: "Support" }]} />

      <section className="container-page py-12 md:py-16">
        <p className="eyebrow">We’re here to help</p>
        <h2 className="mt-2 max-w-[18ch] font-heading text-[32px] leading-[1.05] font-bold text-heading md:text-[44px]">Machine and consumables support</h2>
        <p className="mt-4 max-w-[60ch] text-[15px] leading-7 text-body md:text-[16px]">
          Setting up a machine, choosing the right cans, containers or leads, or checking on an order: pick the quickest way to reach us.
        </p>

        <ul className="mt-10 grid gap-4 md:grid-cols-3 lg:gap-5">
          {CHANNELS.map((c) => (
            <li key={c.title} className="reveal">
              <a href={c.href} {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={`group lift flex h-full flex-col rounded-[10px] border p-6 ${c.primary ? "border-accent bg-accent text-snow" : "border-line bg-white hover:border-navy"}`}>
                <span className={`grid h-12 w-12 place-items-center rounded-full ${c.primary ? "bg-snow/15" : "bg-accent-soft text-accent"}`}>{c.icon}</span>
                <span className={`mt-5 font-heading text-[20px] leading-tight font-bold ${c.primary ? "" : "text-heading"}`}>{c.title}</span>
                <span className={`mt-2 flex-1 text-[14px] leading-6 ${c.primary ? "text-snow/85" : "text-body"}`}>{c.text}</span>
                <span className={`mt-5 inline-flex items-center gap-2 text-[13px] font-bold tracking-wider uppercase ${c.primary ? "" : "text-ink"}`}>
                  {c.cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-surface py-12 md:py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="eyebrow">Shop by need</p>
            <h2 className="mt-2 font-heading text-[28px] leading-tight font-bold text-heading md:text-[36px]">Find the right product</h2>
            <ul className="mt-6 grid gap-3">
              <li>
                <Link href="/shop?cat=machines" className="group lift flex items-center gap-4 rounded-[10px] border border-line bg-white p-4 hover:border-navy">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy text-white"><BagIcon className="h-5 w-5" /></span>
                  <span className="flex-1"><span className="block font-bold text-ink">Machines</span><span className="text-[13px] text-body">Can sealing machines</span></span>
                  <ArrowRight className="h-5 w-5 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
                </Link>
              </li>
              {CONSUMABLE_LINKS.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="group lift flex items-center gap-4 rounded-[10px] border border-line bg-white p-4 hover:border-navy">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent-soft font-heading text-[15px] font-bold text-accent">{c.label[0]}</span>
                    <span className="flex-1"><span className="block font-bold text-ink">{c.label}</span><span className="text-[13px] text-body">Consumables</span></span>
                    <ArrowRight className="h-5 w-5 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow">Questions</p>
            <h2 className="mt-2 font-heading text-[28px] leading-tight font-bold text-heading md:text-[36px]">Frequently asked</h2>
            <div className="mt-6 divide-y divide-line border-y border-line">
              {FAQS.map((f, i) => (
                <details key={f.q} className="group py-1" open={i === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-heading text-[17px] font-bold text-heading md:text-[19px] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="pb-5 text-[15px] leading-7 text-body">{f.a}</div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-12 md:py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[10px] bg-navy p-8 text-white md:flex-row md:items-center md:p-10">
          <div>
            <h2 className="font-heading text-[24px] leading-tight font-bold md:text-[30px]">Still need help?</h2>
            <p className="mt-2 text-[15px] text-white/75">Our team can help with machines, consumables and orders.</p>
          </div>
          {WHATSAPP_URL ? <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-accent shrink-0"><WhatsAppIcon className="h-5 w-5" />Chat on WhatsApp</a> : <Link href="/contact" className="btn btn-accent shrink-0">Contact us</Link>}
        </div>
      </section>
    </>
  );
}
