import Link from "next/link";
import { ArrowUpRight } from "./icons";
import { FREE_DELIVERY_ABOVE } from "./site-config";

/** Ruby Red strip above the header (scrolls away; the header below it is sticky). */
export function AnnouncementBar() {
  return (
    <div className="bg-accent text-snow">
      <div className="container-page flex h-10 items-center justify-center gap-4 text-[13px] sm:justify-between md:text-[15px]">
        <p className="truncate">
          <span className="sm:hidden">Free delivery over {FREE_DELIVERY_ABOVE} · Buy more, get 1 free</span>
          <span className="hidden sm:inline">Free delivery on orders over {FREE_DELIVERY_ABOVE}. Wholesale pricing on every bulk order.</span>
        </p>
        <Link href="/shop" className="hidden shrink-0 items-center gap-1 font-medium hover:underline sm:flex">
          Shop the offer <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
