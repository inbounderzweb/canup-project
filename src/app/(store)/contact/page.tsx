import type { Metadata } from "next";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { ChatIcon, WhatsAppIcon } from "@/components/store/icons";
import { CONTACT_EMAIL, WHATSAPP_URL } from "@/components/store/site-config";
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
            Questions about an order, a bulk quotation or a custom can? Send us a message and our team will get back to you.
          </p>
          {WHATSAPP_URL && (
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-center gap-4 lift bg-surface p-5 hover:bg-accent-soft">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#25D366] text-snow"><WhatsAppIcon className="h-6 w-6" /></span>
              <span className="font-bold text-ink">Chat on WhatsApp</span>
            </a>
          )}
          {CONTACT_EMAIL && (
            <a href={`mailto:${CONTACT_EMAIL}`} className="mt-6 flex items-center gap-4 lift bg-surface p-5 hover:bg-accent-soft">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-snow"><ChatIcon className="h-6 w-6" /></span>
              <span><span className="block font-bold text-ink">Email us</span><span className="text-[14px] break-all text-body">{CONTACT_EMAIL}</span></span>
            </a>
          )}
        </div>
        <div className="rise-in border border-line p-6 md:p-10">
          <h2 className="mb-6 font-heading text-[28px] font-bold text-heading">Send us a message</h2>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
