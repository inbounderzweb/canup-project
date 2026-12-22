import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { CustomOrder, SectionHeading, UspStrip, WHY_CHOOSE } from "@/components/store/home/sections";

export const metadata: Metadata = {
  title: "About Us",
  description: "Canup supplies quality cans in bulk to vendors, distributors, retailers and manufacturers, with transparent wholesale pricing and custom options.",
  alternates: { canonical: "/about" },
};

const S = "/canup/site";
const MISSION = [
  { icon: `${S}/mission.svg`, title: "Our Mission", text: "To make quality cans easy to buy in bulk: clear wholesale pricing, low minimum order quantities and reliable supply for businesses of every size." },
  { icon: `${S}/vision.svg`, title: "Our Vision", text: "To become the most trusted can supplier for vendors and manufacturers by combining consistent quality, fair bulk pricing and dependable delivery." },
];
// The range, with the photos and captions the homepage's packaging section uses (src/components/store/cinematic/packaging.tsx).
const RANGE = [
  { src: "/images/packaging/printed-paper-bowls.jpg", title: "Printed paper bowls", note: "Full-colour printed sidewalls" },
  { src: "/images/packaging/transparent-container.jpg", title: "Transparent containers", note: "Clear containers, contents on show" },
  { src: "/images/packaging/sealed-paper-bowl.jpg", title: "Sealed paper bowl", note: "Metal easy-open lid, sealed on our machine" },
];

export default function AboutPage() {
  return (
    <>
      <Breadcrumb title="About Us" items={[{ label: "Home", href: "/" }, { label: "About us" }]} />

      <section className="container-page grid items-center gap-10 py-14 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="reveal relative aspect-[4/3] overflow-hidden rounded-[10px] bg-surface">
          <Image src="/images/packaging/sample-lineup.jpg" alt="Canup's sample range: printed cans, bowls and cups in several sizes" fill preload sizes="(min-width:1024px) 50vw, 100vw" className="image-drift object-cover" />
        </div>
        <div className="reveal">
          <p className="eyebrow">Who we are</p>
          <h2 className="mt-2 font-heading text-[34px] leading-[1.05] font-bold text-heading md:text-[46px]">Bulk buying, made simple.</h2>
          <p className="mt-5 text-[15px] leading-7 text-body md:text-[16px]">
            Canup is built around one simple idea: buying cans in bulk should be simple and transparent. We supply aluminium, tin, beverage, food storage and custom cans with clear quantity-based pricing. Whether you need a standard stock size or a custom-printed run, every Canup order is handled with care.
          </p>
          <p className="mt-4 text-[15px] leading-7 text-body md:text-[16px]">
            Our team works closely with each vendor on specifications, packaging and delivery schedules. We don’t believe in one-size-fits-all. We’re here to help you find the can that fits your product and your budget.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/shop" className="btn btn-accent">Shop cans</Link>
            <Link href="/contact" className="btn btn-outline">Contact us</Link>
          </div>
        </div>
      </section>

      <UspStrip />

      <section className="container-page grid gap-5 py-14 md:grid-cols-2 md:py-20">
        {MISSION.map((m) => (
          <div key={m.title} className="reveal flex flex-col gap-5 rounded-[10px] border border-line p-7 sm:flex-row sm:items-start md:p-9">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-accent-soft">
              {/* eslint-disable-next-line @next/next/no-img-element -- small decorative vector */}
              <img src={m.icon} alt="" width={32} height={32} className="h-8 w-8 object-contain" />
            </div>
            <div>
              <h3 className="font-heading text-[26px] leading-tight font-bold text-heading">{m.title}</h3>
              <p className="mt-2 text-[15px] leading-7 text-body">{m.text}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="bg-surface py-14 md:py-20">
        <div className="container-page">
          <SectionHeading center eyebrow="The Canup difference" title="Why Choose Us" />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
            {WHY_CHOOSE.map((w, i) => (
              <li key={w.title} className="reveal flex flex-col bg-white p-6 md:p-7">
                <span className="font-heading text-[40px] leading-none font-extrabold text-accent">0{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element -- small decorative vector */}
                <img src={w.icon} alt="" width={56} height={56} className="mt-4 h-14 w-14 object-contain" />
                <h3 className="mt-4 font-heading text-[21px] leading-tight font-bold text-heading">{w.title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-body">{w.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-page py-10 md:py-20">
        <SectionHeading eyebrow="What we make" title="Cans and containers, made to order" action={<Link href="/shop" className="link-underline">Shop all</Link>} />
        <ul className="grid gap-4 sm:grid-cols-3 md:gap-5">
          {RANGE.map((r) => (
            <li key={r.src} className="reveal">
              <Link href="/shop" className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[10px] bg-surface">
                  <Image src={r.src} alt={r.title} fill sizes="(min-width:640px) 32vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <h3 className="mt-4 font-heading text-[22px] leading-tight font-bold text-heading">{r.title}</h3>
                <p className="mt-1 text-[14px] text-body">{r.note}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <CustomOrder />
    </>
  );
}
