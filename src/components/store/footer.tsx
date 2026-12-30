import Link from "next/link";
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from "./icons";
import { Logo } from "./logo";
import { enquiryHref } from "@/lib/enquiry";
import { CONSUMABLE_LINKS, CONTACT_EMAIL, SOCIAL } from "./site-config";

const SOCIAL_ICON = { instagram: InstagramIcon, facebook: FacebookIcon, whatsapp: WhatsAppIcon } as const;
const heading = "mb-5 font-heading text-[18px] font-bold text-heading";
const link = "text-[15px] text-body transition-colors hover:text-ink";

export function Footer() {
  return (
    <footer className="mt-16 brand-pattern bg-surface text-body [--pattern-opacity:0.18] md:mt-24">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:py-16 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr] lg:gap-10">
        <div className="col-span-2 lg:col-span-1">
          <Logo className="text-[42px]" />
          <p className="mt-4 text-[11px] tracking-[0.3em] text-ink uppercase">Beyond the ordinary</p>
          <p className="mt-5 max-w-[300px] text-[15px] leading-7">
            Quality cans supplied in bulk to vendors, distributors and manufacturers, with transparent wholesale pricing.
          </p>
          {SOCIAL.length > 0 && <ul className="mt-6 flex gap-3">
            {SOCIAL.map((s) => {
              const Icon = SOCIAL_ICON[s.icon];
              return (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}
                    className="grid h-10 w-10 place-items-center rounded-full bg-accent text-snow transition-colors hover:bg-navy hover:text-white">
                    <Icon className="h-[18px] w-[18px]" />
                  </a>
                </li>
              );
            })}
          </ul>}
        </div>

        <div>
          <h2 className={heading}>Shop</h2>
          <ul className="space-y-3">
            <li><Link href="/shop?cat=machines" className={link}>Machines</Link></li>
            {CONSUMABLE_LINKS.map((c) => <li key={c.href}><Link href={c.href} className={link}>{c.label}</Link></li>)}
            <li><Link href="/shop" className={link}>All products</Link></li>
            <li><Link href="/custom-printing" className={link}>Custom printing</Link></li>
          </ul>
        </div>

        <div>
          <h2 className={heading}>Help Center</h2>
          <ul className="space-y-3">
            <li><Link href="/support" className={link}>Support</Link></li>
            <li><Link href="/about" className={link}>About Us</Link></li>
            <li><Link href="/contact" className={link}>Contact Us</Link></li>
            <li><Link href="/account" className={link}>My Account</Link></li>
            <li><Link href="/account/orders" className={link}>Order Tracking</Link></li>
          </ul>
        </div>

        <div className="col-span-2 lg:col-span-1">
          <h2 className={heading}>Get in touch</h2>
          <ul className="space-y-3">
            <li><Link href="/contact" className={link}>Send us a message</Link></li>
            <li><Link href={enquiryHref("bulk")} className={link}>Ask for a bulk quotation</Link></li>
            {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a></li>}
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        {/* Extra bottom padding keeps the copyright clear of the floating WhatsApp button on phones. */}
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 pb-20 text-center text-[13px] md:flex-row md:pb-5 md:text-left md:text-sm">
          <p>© {new Date().getFullYear()} Canup. All rights reserved.</p>
          <p>Cash on delivery · Prices in US dollars</p>
        </div>
      </div>
    </footer>
  );
}
