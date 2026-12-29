import { getHomeCatalogue, getQuoteProductOptions } from "@/server/catalogue/queries";
import { SmoothScroll } from "@/components/store/cinematic/smooth-scroll";
import { Hero } from "@/components/store/cinematic/hero";
import { Engineering } from "@/components/store/cinematic/engineering";
import { Process } from "@/components/store/cinematic/process";
import { Packaging } from "@/components/store/cinematic/packaging";
import { Collection } from "@/components/store/cinematic/collection";
import { BulkOrder } from "@/components/store/cinematic/bulk-order";
import { TextBand, TextMotion } from "@/components/store/cinematic/scroll-text";

export const revalidate = 300; // catalogue changes made in the admin appear within 5 minutes

/**
 * Cinematic homepage: the machine (hero → engineering), then the products straight away (collection), how it works and
 * what it packs (process → packaging), and the enquiry form. Products come from the same admin-managed catalogue as /shop.
 */
export default async function HomePage() {
  // The storytelling must still render if the catalogue is briefly unreachable: fall back to the empty states.
  const [products, options] = await Promise.all([getHomeCatalogue(8), getQuoteProductOptions()]).catch((e) => {
    console.error("home catalogue", e instanceof Error ? e.message : e);
    return [[], []] as [Awaited<ReturnType<typeof getHomeCatalogue>>, Awaited<ReturnType<typeof getQuoteProductOptions>>];
  });

  return (
    <TextMotion>
      <SmoothScroll />
      <Hero />
      <Engineering />
      <Collection products={products} />
      <Process />
      <TextBand tone="red" rows={[["Precision", "Speed", "Consistency"], ["Seal", "Protect", "Deliver"]]} />
      <Packaging />
      <TextBand rows={[["Cans", "Cups", "Bowls", "Containers"], ["Made", "For", "Every", "Business"]]} />
      <BulkOrder products={options} />
    </TextMotion>
  );
}
