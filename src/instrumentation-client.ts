// Next.js calls this as every client-side navigation starts (Link, router.push/replace, back and forward).
// It tells <NavigationLoader /> to show the brand loader.
import { FILTER_KEYS } from "@/lib/shop-query";

export function onRouterTransitionStart(url: string) {
  const to = new URL(url, window.location.href);
  const from = new URL(window.location.href);
  // Choosing a size on a product page only rewrites ?variant=, and #anchors stay on the page: no loader for those.
  to.searchParams.delete("variant");
  from.searchParams.delete("variant");
  // Shop filters update the grid in place, with their own feedback.
  if (to.pathname === "/shop") for (const k of FILTER_KEYS) { to.searchParams.delete(k); from.searchParams.delete(k); }
  if (to.pathname === from.pathname && to.search === from.search) return;
  // Deferred: React does not allow state updates at the exact moment Next calls this.
  const leaving = window.location.pathname + window.location.search;
  window.setTimeout(() => window.dispatchEvent(new CustomEvent("canup:navigate", { detail: leaving })), 0);
}
