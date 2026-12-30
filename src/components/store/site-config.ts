// Single source for storefront navigation, contact and store details (header, footer, home).

const link = (v: string | undefined) => (v && /^https:\/\//i.test(v.trim()) ? v.trim() : null);
const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

/** Canup's own contact details, from .env. Anything left empty is simply not shown. */
export const WHATSAPP_URL = digits.length >= 8 ? `https://wa.me/${digits}` : null;
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;
export const SOCIAL = [
  { label: "Instagram", href: link(process.env.NEXT_PUBLIC_INSTAGRAM_URL), icon: "instagram" },
  { label: "Facebook", href: link(process.env.NEXT_PUBLIC_FACEBOOK_URL), icon: "facebook" },
  { label: "WhatsApp", href: WHATSAPP_URL, icon: "whatsapp" },
].filter((s) => s.href) as { label: string; href: string; icon: "instagram" | "facebook" | "whatsapp" }[];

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

/** Display name for a category: the stored name with a capital first letter. */
export const categoryLabel = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
