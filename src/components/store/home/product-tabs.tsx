"use client";

import { useState, type ReactNode } from "react";

/** Tab strip over server-rendered panels. Hidden panels stay in the DOM; their lazy images load only when shown. */
export function ProductTabs({ tabs }: { tabs: { label: string; panel: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div role="tablist" aria-label="Product groups" className="no-scrollbar -mx-4 mb-7 flex gap-2 overflow-x-auto px-4 md:mx-0 md:mb-9 md:px-0">
        {tabs.map((t, i) => (
          <button key={t.label} type="button" role="tab" id={`tab-${i}`} aria-controls={`panel-${i}`} aria-selected={i === active} onClick={() => setActive(i)}
            className={`shrink-0 rounded-full border px-5 py-2.5 text-[14px] font-bold uppercase transition-colors ${i === active ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.label} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== active}>{t.panel}</div>
      ))}
    </div>
  );
}
