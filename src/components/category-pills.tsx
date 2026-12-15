"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES, getCategoryLabel } from "@/lib/deals";
import { buildFeedHref, type FeedFilters } from "@/lib/feed-filters";
import { cn } from "@/lib/utils";

export function CategoryPills({ filters }: { filters: FeedFilters }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeCategory = filters.category;
  const activeLabel = activeCategory ? getCategoryLabel(activeCategory) : "Tout";

  const pillClass = (active: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-8",
      active
        ? "border-foreground bg-foreground text-surface"
        : "border-input-border bg-surface text-muted hover:border-foreground/40 hover:text-foreground"
    );

  const items = [
    {
      href: buildFeedHref(filters, { category: undefined, size: undefined }),
      label: "Tout",
      active: !activeCategory,
    },
    ...CATEGORIES.map((category) => ({
      href: buildFeedHref(filters, { category: category.value, size: undefined }),
      label: category.label,
      active: activeCategory === category.value,
    })),
  ];

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <nav aria-label="Catégories">
      {/* Mobile : menu compact repliable */}
      <div className="sm:hidden" onKeyDown={handleKeyDown}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-input-border bg-surface px-4 py-2.5 text-xs font-medium text-foreground transition-colors duration-150 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="text-muted">Catégorie :</span>
            <span className="font-semibold text-foreground">{activeLabel}</span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted transition-transform duration-150 ease-out",
              open && "rotate-180"
            )}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div className="animate-panel-in mt-2 flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={pillClass(item.active)}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Tablette & desktop : barre directe */}
      <div className="hidden flex-wrap items-center gap-2 sm:flex">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={pillClass(item.active)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
