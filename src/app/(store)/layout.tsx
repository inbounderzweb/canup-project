import { CartProvider } from "@/components/store/cart-context";
import { AnnouncementBar } from "@/components/store/announcement-bar";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { PopupBanner } from "@/components/store/popup-banner";
import { CampaignTracker } from "@/components/store/campaign-tracker";
import { Suspense } from "react";
import { HomeSwitch } from "@/components/store/cinematic/home-switch";
import { HomeFooter } from "@/components/store/cinematic/home-footer";
import { StoreSkin } from "@/components/store/store-skin";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <StoreSkin>
    <CartProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-200 focus:bg-navy focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      {/* The cinematic homepage opens full-bleed: no announcement strip, and a dark footer of its own. */}
      <HomeSwitch><AnnouncementBar /></HomeSwitch>
      <Header />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <HomeSwitch home={<HomeFooter />}><Footer /></HomeSwitch>
      <PopupBanner />
      <Suspense fallback={null}><CampaignTracker /></Suspense>
    </CartProvider>
    </StoreSkin>
  );
}
