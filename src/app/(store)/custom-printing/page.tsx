import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { ArrowRight, CheckIcon, WhatsAppIcon } from "@/components/store/icons";
import { WHATSAPP_URL } from "@/components/store/site-config";
import { enquiryHref } from "@/lib/enquiry";

export const metadata: Metadata = {
  title: "Custom printing",
  description: "Custom printed cans, containers and bowls with your brand: share your artwork, sizes and quantities and Canup will send options and a quotation.",
  alternates: { canonical: "/custom-printing" },
};

const ENQUIRE = enquiryHref("custom"); // opens the homepage enquiry form on "Custom order"

const STEPS = [
  { title: "Share your design", text: "Send your artwork or logo, the colours you want and the can or container size." },
  { title: "Get options and a quote", text: "We confirm what's possible for your design and quantity, and send you a quotation." },
  { title: "We produce your run", text: "Once you approve, your printed packaging is produced and delivered to you." },
];

const WHAT = [
  "Your logo, artwork and brand colours",
  "Cans, containers, cups and bowls",
  "Sizes to match your product",
  "Bulk quantities for production runs",
];

const GALLERY = [
  { src: "/images/packaging/printed-paper-bowls.jpg", w: 500, h: 290, alt: "Full-colour printed paper bowls" },
  { src: "/images/packaging/gold-containers.jpg", w: 380, h: 215, alt: "Gold-coloured cups and gold-lined bowls" },
  { src: "/images/packaging/large-printed-bowl.jpg", w: 275, h: 290, alt: "Large printed bowl" },
];

export default function CustomPrintingPage() {
  return (
    <>
      <Breadcrumb title="Custom printing" items={[{ label: "Home", href: "/" }, { label: "Custom printing" }]} />

      {/* Intro: the promise, what can be printed, the two ways to start */}
      <section className="container-page grid items-center gap-10 py-12 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="reveal relative aspect-[4/3] overflow-hidden rounded-[10px] bg-surface">
          <Image src="/images/packaging/sample-lineup.jpg" alt="Printed cans, bowls and cups from the Canup sample range" fill preload sizes="(min-width:1024px) 50vw, 100vw" className="image-drift object-cover" />
        </div>
        <div className="reveal">
          <p className="eyebrow">Your brand, on the can</p>
          <h2 className="mt-2 font-heading text-[34px] leading-[1.05] font-bold text-heading md:text-[46px]">Packaging printed for your product</h2>
          <p className="mt-5 text-[15px] leading-7 text-body md:text-[16px]">
            Stand out on the shelf with cans and containers that carry your design. Tell us what you have in mind and we’ll work out the options for your artwork, size and quantity.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {WHAT.map((w) => (
              <li key={w} className="flex items-start gap-3 text-[15px] text-body">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-snow"><CheckIcon className="h-3 w-3" strokeWidth={3} /></span>{w}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={ENQUIRE} className="btn btn-accent">Send a printing enquiry<ArrowRight className="h-4 w-4" /></Link>
            {WHATSAPP_URL && <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-outline"><WhatsAppIcon className="h-5 w-5" />Discuss on WhatsApp</a>}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-surface py-12 md:py-20">
        <div className="container-page">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 font-heading text-[28px] leading-tight font-bold text-heading md:text-[38px]">From your design to your shelf</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="reveal relative flex flex-col rounded-[10px] border border-line bg-white p-6 md:p-7">
                <span className="font-heading text-[44px] leading-none font-extrabold text-accent">0{i + 1}</span>
                <h3 className="mt-4 font-heading text-[21px] leading-tight font-bold text-heading">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-body">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Examples */}
      <section className="container-page py-12 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Printed examples</p>
            <h2 className="mt-2 font-heading text-[28px] leading-tight font-bold text-heading md:text-[38px]">Colour that sells</h2>
          </div>
          <Link href="/shop?cat=consumables" className="link-underline">Browse consumables<ArrowRight className="h-4 w-4" /></Link>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-3 md:gap-5">
          {GALLERY.map((g) => (
            <li key={g.src} className="reveal relative aspect-[4/3] overflow-hidden rounded-[10px] bg-surface">
              <Image src={g.src} alt={g.alt} fill sizes="(min-width:640px) 32vw, 100vw" className="object-cover transition-transform duration-500 hover:scale-105" />
            </li>
          ))}
        </ul>
      </section>

      {/* Closing call to action */}
      <section className="container-page pb-12 md:pb-20">
        <div className="brand-pattern brand-pattern-white flex flex-col items-start justify-between gap-6 rounded-[10px] bg-accent p-8 text-snow [--pattern-opacity:0.12] md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="font-heading text-[26px] leading-tight font-bold md:text-[34px]">Ready to print your brand?</h2>
            <p className="mt-2 max-w-[52ch] text-[15px] text-snow/85">Send your artwork, sizes and quantities, and we’ll come back with options and a quotation.</p>
          </div>
          <Link href={ENQUIRE} className="btn btn-navy shrink-0">Start your custom order<ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </>
  );
}
