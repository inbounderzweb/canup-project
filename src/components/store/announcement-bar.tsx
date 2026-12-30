import Link from "next/link";
import { ArrowUpRight } from "./icons";

/** Ruby Red strip above the header (scrolls away; the header below it is sticky). */
export function AnnouncementBar() {
  return (
    <div className="bg-accent text-snow">
      <div className="container-page flex h-10 items-center justify-center gap-4 text-[13px] sm:justify-between md:text-[15px]">
        <p className="truncate">
          <span className="sm:hidden">Wholesale prices, delivered worldwide</span>
          <span className="hidden sm:inline">Wholesale pricing on every bulk order. Delivered worldwide.</span>
        </p>
        <Link href="/shop" className="hidden shrink-0 items-center gap-1 font-medium hover:underline sm:flex">
          Shop now <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
