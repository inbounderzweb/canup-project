import type { Metadata } from "next";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { PinIcon, WhatsAppIcon } from "@/components/store/icons";
import { STORES, WHATSAPP_URL, mapUrl } from "@/components/store/site-config";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Get in touch with Canup for bulk orders, quotations and custom can enquiries.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <Breadcrumb title="Contact Us" items={[{ label: "Home", href: "/" }, { label: "Contact us" }]} />
      <section className="container-page grid gap-10 py-14 md:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="eyebrow">Get in touch</p>
          <h2 className="mt-2 font-heading text-[34px] leading-[1.05] font-bold text-heading md:text-[44px]">Let’s find the right can</h2>
          <p className="mt-4 text-[15px] leading-7 text-body">
            Questions about an order, a bulk quotation or a custom can? Send us a message and our team will get back to you, or chat with us on WhatsApp.
          </p>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-center gap-4 lift bg-surface p-5 hover:bg-accent-soft">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#25D366] text-white"><WhatsAppIcon className="h-6 w-6" /></span>
            <span><span className="block font-bold text-ink">Chat on WhatsApp</span><span className="text-[14px] text-body">Usually replies within the day</span></span>
          </a>
          <h3 className="mt-10 flex items-center gap-2 font-heading text-[22px] font-bold text-heading"><PinIcon className="h-5 w-5 text-accent" />Visit a store</h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {STORES.map((s) => (
              <li key={s.name} className="reveal">
                <a href={mapUrl(s.q)} target="_blank" rel="noopener noreferrer" className="flex gap-3 lift border border-line p-4 hover:border-navy">
                  <PinIcon className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                  <span><span className="block font-bold text-ink">{s.name}</span><span className="text-[13px] text-body">Bengaluru · Get directions</span></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="rise-in border border-line p-6 md:p-10">
          <h2 className="mb-6 font-heading text-[28px] font-bold text-heading">Send us a message</h2>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
