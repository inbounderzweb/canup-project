// Next.js calls this as every client-side navigation starts (Link, router.push/replace, back and forward).
// It tells <NavigationLoader /> to show the brand loader.
export function onRouterTransitionStart(url: string) {
  const to = new URL(url, window.location.href);
  const from = new URL(window.location.href);
  // Choosing a size on a product page only rewrites ?variant=, and #anchors stay on the page: no loader for those.
  to.searchParams.delete("variant");
  from.searchParams.delete("variant");
  if (to.pathname === from.pathname && to.search === from.search) return;
  // Deferred: React does not allow state updates at the exact moment Next calls this.
  window.setTimeout(() => window.dispatchEvent(new Event("canup:navigate")), 0);
}
