import Link from "next/link";

type Crumb = { label: string; href?: string };

/** Full-width page band with breadcrumbs (and an optional page title). Server component. */
export function Breadcrumb({ items, title }: { items: Crumb[]; title?: string }) {
  return (
    <div className="brand-pattern bg-surface">
      <div className={`container-page ${title ? "py-8 md:py-12" : "py-4 md:py-6"}`}>
        {title && <h1 className="rise-in mb-2 font-heading text-[34px] leading-none font-bold text-heading md:text-[48px]">{title}</h1>}
        <nav aria-label="Breadcrumb">
          <ol className="flex min-w-0 items-center text-[14px] text-body md:text-[15px]">
            {items.map((c, i) => {
              const last = i === items.length - 1;
              return (
                <li key={`${c.label}-${i}`} className={`flex items-center ${last ? "min-w-0" : "shrink-0"}`}>
                  {last || !c.href ? (
                    <span aria-current={last ? "page" : undefined} className="truncate text-muted">{c.label}</span>
                  ) : (
                    <Link href={c.href} className="text-ink transition-colors hover:text-accent">{c.label}</Link>
                  )}
                  {!last && <span className="mx-3 text-muted" aria-hidden="true">/</span>}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}
