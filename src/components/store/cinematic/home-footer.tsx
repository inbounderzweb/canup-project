import Link from "next/link";
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from "@/components/store/icons";
import { Logo } from "@/components/store/logo";
import { CONTACT_EMAIL, SOCIAL } from "@/components/store/site-config";

const SOCIAL_ICON = { instagram: InstagramIcon, facebook: FacebookIcon, whatsapp: WhatsAppIcon } as const;
const head = "mb-5 text-[11px] font-semibold tracking-[0.3em] text-white uppercase";
const link = "text-[15px] text-silver transition-colors hover:text-white";

/** Dark footer used on the cinematic homepage; every other page keeps the standard storefront footer. */
export function HomeFooter() {
  return (
    <footer className="cine-chrome brand-pattern [--pattern-opacity:0.14] light:[--pattern-opacity:0.12] before:[mask-image:linear-gradient(180deg,transparent,#000_35%)] relative overflow-clip border-t border-white/10 bg-coal text-silver">
      <div className="container-page grid gap-12 pt-20 pb-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo className="text-[44px] text-white!" />
          <p className="mt-4 text-[11px] tracking-[0.3em] text-white uppercase">Beyond the ordinary</p>
          <p className="mt-5 max-w-[320px] text-[15px] leading-7 text-silver-dim">
            Sealing machines, cans and containers, supplied in bulk with transparent wholesale pricing.
          </p>
          {SOCIAL.length > 0 && <ul className="mt-7 flex gap-3">
            {SOCIAL.map((s) => {
              const Icon = SOCIAL_ICON[s.icon];
              return (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}
                    className="grid h-10 w-10 place-items-center border border-white/15 text-silver transition-colors hover:border-gold hover:text-gold-soft">
                    <Icon className="h-[17px] w-[17px]" />
                  </a>
                </li>
              );
            })}
          </ul>}
        </div>
        <nav aria-label="Homepage sections">
          <h2 className={head}>Explore</h2>
          <ul className="space-y-3">
            <li><a href="#technology" className={link}>Technology</a></li>
            <li><a href="#how-it-works" className={link}>How it works</a></li>
            <li><a href="#packaging" className={link}>Packaging</a></li>
            <li><a href="#bulk-order" className={link}>Bulk orders</a></li>
          </ul>
        </nav>
        <nav aria-label="Shop and help">
          <h2 className={head}>Shop &amp; help</h2>
          <ul className="space-y-3">
            <li><Link href="/shop?cat=machines" className={link}>Machines</Link></li>
            <li><Link href="/shop?cat=consumables" className={link}>Consumables</Link></li>
            <li><Link href="/custom-printing" className={link}>Custom printing</Link></li>
            <li><Link href="/support" className={link}>Support</Link></li>
            <li><Link href="/about" className={link}>About us</Link></li>
            <li><Link href="/account/orders" className={link}>Order tracking</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className={head}>Get in touch</h2>
          <ul className="space-y-3">
            <li><Link href="/contact" className={link}>Send us a message</Link></li>
            <li><a href="#bulk-order" className={link}>Ask for a quotation</a></li>
            {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a></li>}
          </ul>
        </div>
      </div>
      <div>
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 pb-20 text-center text-[13px] text-silver-dim md:flex-row md:pb-6 md:text-left">
          <p>© {new Date().getFullYear()} Canup. All rights reserved.</p>
          <p>Cash on delivery</p>
        </div>
      </div>
    </footer>
  );
}
