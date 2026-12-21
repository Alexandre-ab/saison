"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildFeedHref, type FeedFilters } from "@/lib/feed-filters";
import { cn } from "@/lib/utils";

const PRIMARY_COUNT = 6;

const pillClass = (active: boolean) =>
  cn(
    "inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-8",
    active
      ? "border-foreground bg-foreground text-surface"
      : "border-input-border bg-surface text-muted hover:border-foreground/40 hover:text-foreground"
  );

export function BrandPills({
  filters,
  availableBrands,
}: {
  filters: FeedFilters;
  availableBrands: string[];
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();

  if (availableBrands.length === 0) return null;

  const activeKey = filters.brand?.toLowerCase();
  const isActive = (brand: string) => brand.toLowerCase() === activeKey;

  const primary = availableBrands.slice(0, PRIMARY_COUNT);
  const activeBrand =
    filters.brand && (availableBrands.find(isActive) ?? filters.brand);
  // Marque active hors des 6 premières : remontée dans la rangée principale
  if (activeBrand && !primary.some(isActive)) primary.push(activeBrand);
  const others = availableBrands.slice(PRIMARY_COUNT).filter((b) => !isActive(b));

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  const brandLink = (brand: string) => (
    <Link
      key={brand}
      href={buildFeedHref(filters, { brand })}
      aria-current={isActive(brand) ? "page" : undefined}
      className={pillClass(isActive(brand))}
    >
      {brand}
    </Link>
  );

  return (
    <nav aria-label="Par marque" onKeyDown={handleKeyDown}>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <span className="shrink-0 pr-1 text-[11px] font-medium uppercase tracking-wider text-muted">
          Marques
        </span>
        <Link
          href={buildFeedHref(filters, { brand: undefined })}
          aria-current={!filters.brand ? "page" : undefined}
          className={pillClass(!filters.brand)}
        >
          Tout
        </Link>
        {primary.map(brandLink)}
        {others.length > 0 && (
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls={panelId}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium text-foreground underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:min-h-8"
          >
            Autres ({others.length})
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none",
                open && "rotate-90"
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {open && others.length > 0 && (
        <div
          id={panelId}
          className="animate-panel-in mt-2 flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3"
        >
          {others.map(brandLink)}
        </div>
      )}
    </nav>
  );
}
