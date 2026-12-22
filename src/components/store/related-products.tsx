import Link from "next/link";
import type { ProductCardDTO } from "@/lib/catalogue-types";
import { ScrollRow } from "./home/scroll-row";
import { ArrowRight } from "./icons";
import { ProductCard } from "./product-cards";

/** "You may also like" row: native scroll-snap with arrows. */
export function RelatedProducts({ products, title = "You May Also Like" }: { products: ProductCardDTO[]; title?: string }) {
  if (products.length === 0) return null;
  return (
    <section className="mt-16 md:mt-24" aria-label={title}>
      <ScrollRow eyebrow="Related products" title={title}
        action={<Link href="/shop" className="link-underline shrink-0 text-[14px]">View all<ArrowRight className="h-4 w-4" /></Link>}>
        {products.map((p) => (
          <li key={p.id} className="w-[64%] shrink-0 snap-start sm:w-[42%] md:w-[calc((100%-3*1.5rem)/4)]">
            <ProductCard p={p} sizes="(min-width:768px) 24vw, 64vw" />
          </li>
        ))}
      </ScrollRow>
    </section>
  );
}
