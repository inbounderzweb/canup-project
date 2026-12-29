// Single source for storefront navigation, contact and store details (header, footer, home).

export const SITE_ASSETS = "/canup/site";
export const WHATSAPP_URL = "https://wa.me/919019951335";
import { formatMoney } from "@/lib/currency";

/** Advertised free-delivery threshold, in cents. The amount checkout actually applies is set per delivery method in
 * admin (Delivery); keep the two equal. */
export const FREE_DELIVERY_ABOVE_CENTS = 109_900;
export const FREE_DELIVERY_ABOVE = formatMoney(FREE_DELIVERY_ABOVE_CENTS);

/** Consumables dropdown. The slugs are categories created by scripts/canup/seed-nav-categories.ts. */
export const CONSUMABLE_LINKS = [
  { label: "Cans", href: "/shop?cat=cans" },
  { label: "Containers", href: "/shop?cat=containers" },
  { label: "Leads", href: "/shop?cat=leads" },
] as const;

/** Main navigation (header, mobile menu). A link with ?cat= is shown as current while the shop is on that category. */
export const NAV = [
  { label: "Home", href: "/" },
  { label: "Machines", href: "/shop?cat=machines" },
  { label: "Consumables", href: "/shop?cat=consumables", children: CONSUMABLE_LINKS },
  { label: "Support", href: "/support" },
  { label: "Custom printing", href: "/custom-printing" },
  // About us and Contact are left out of the menu for now (Support covers contact); the pages stay live, linked from
  // the footer. To bring them back, add { label: "About us", href: "/about" } and { label: "Contact", href: "/contact" }.
] as const;

export const SOCIAL = [
  { label: "Instagram", href: "https://www.instagram.com/ikonix_perfumer/?hl=en", icon: "instagram" },
  { label: "Facebook", href: "https://www.facebook.com/p/Ikonix-Perfumer-100091090007818/", icon: "facebook" },
  { label: "WhatsApp", href: WHATSAPP_URL, icon: "whatsapp" },
] as const;

export const STORES = [
  { name: "Kammanahalli", q: "IKONIX PERFUMER-Kammanahalli, MARIYAPPA CIRCLE, CMR Main Rd, HRBR Layout 3rd Block, HRBR Layout, Kalyan Nagar, Bengaluru, Karnataka 560043" },
  { name: "Electronic City", q: "circle, opposite to Max, neeladri Nagar, electronic city, Karuna Nagar, Electronic City Phase I, Doddathoguru, Bengaluru, Karnataka 560100" },
  { name: "Indiranagar", q: "198, Manjunatha Complex, Chinmaya Mission Hospital Rd, Indira Nagar II Stage, Hoysala Nagar, Indiranagar, Bengaluru, Karnataka 560038" },
  { name: "Commercial Street", q: "74, Kamaraj Rd, Tasker Town, Sampangi Rama Nagar, Bengaluru, Karnataka 560042" },
] as const;
export const mapUrl = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;

const CATEGORY_LABELS: Record<string, string> = { mens: "Men’s", men: "Men’s", womens: "Women’s", women: "Women’s", unisex: "Unisex" };
/** Display name for a category ("mens" → "Men’s"); falls back to capitalising the stored name. */
export const categoryLabel = (name: string) => CATEGORY_LABELS[name.toLowerCase().replace(/[^a-z]/g, "")] ?? name.charAt(0).toUpperCase() + name.slice(1);
