import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { NavigationLoader } from "@/components/loading/navigation-loader";

// Brand typography. Body: Articulat CF, the brand book's secondary font. Headings: the brand book names TBJ Cinea Sans
// Bold; until its licensed file is available, Outfit Bold stands in. To switch, add the file to ./fonts and replace
// `heading` with localFont({ src: "./fonts/<file>", weight: "700", variable: "--font-brand-heading", display: "swap" }).
// The admin panel uses the same two fonts.
const heading = Outfit({ subsets: ["latin"], weight: "700", variable: "--font-brand-heading", display: "swap" });
const body = localFont({
  src: [
    { path: "./fonts/ArticulatCF-Regular.otf", weight: "400" },
    { path: "./fonts/ArticulatCF-Medium.otf", weight: "500" },
    { path: "./fonts/ArticulatCF-DemiBold.otf", weight: "600" },
    { path: "./fonts/ArticulatCF-Bold.otf", weight: "700" },
  ],
  variable: "--font-brand-body",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Canup | Wholesale Cans for Vendors & Bulk Buyers", template: "%s | Canup" },
  description: "Canup supplies aluminium, tin, beverage and custom cans in bulk to vendors, distributors, retailers and manufacturers, with transparent wholesale pricing and low minimum order quantities.",
  openGraph: { siteName: "Canup", type: "website", locale: "en_IN" },
  icons: { icon: { url: "/canup/brand/mark.svg", type: "image/svg+xml" } }, 
};

export const viewport: Viewport = { themeColor: "#F63119" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme: the homepage's dark/light choice (src/components/store/theme-toggle.tsx). The inline script applies the
    // saved choice before the first paint, so a light-theme visitor never sees a dark frame (Next.js guide:
    // "Preventing flash before hydration"); suppressHydrationWarning lets React accept the attribute it changed.
    <html lang="en" data-theme="dark" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("canup-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()` }} />
      </head>
      <body className="font-sans antialiased">
        {children}
        <NavigationLoader />
      </body>
    </html>
  );
}
