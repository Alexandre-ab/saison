"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES, getCategoryLabel } from "@/lib/deals";
import { buildFeedHref, type FeedFilters } from "@/lib/feed-filters";
import { cn } from "@/lib/utils";

export function CategoryPills({ filters }: { filters: FeedFilters }) {
  const [open, setOpen] = useState(false);

  const activeCategory = filters.category;
  const activeLabel = activeCategory ? getCategoryLabel(activeCategory) : "Tout";

  const pillClass = (active: boolean) =>
    cn(
      "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
      active
        ? "border-foreground bg-foreground text-surface"
        : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground"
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

  return (
    <nav aria-label="Catégories">
      {/* Mobile : menu compact repliable */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-2xl border border-border bg-surface px-4 py-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/25 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-muted"
              strokeWidth={1.75}
            />
            <span className="text-muted">Catégorie :</span>
            <span className="font-semibold text-foreground">{activeLabel}</span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted transition-transform duration-200",
              open && "rotate-180"
            )}
            strokeWidth={1.75}
          />
        </button>

        <div
          aria-hidden={!open}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            open
              ? "mt-2 grid-rows-[1fr] opacity-100"
              : "pointer-events-none grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="overflow-hidden">
            <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  tabIndex={open ? 0 : -1}
                  onClick={() => setOpen(false)}
                  className={pillClass(item.active)}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tablette & desktop : barre directe */}
      <div className="hidden flex-wrap items-center gap-2 sm:flex">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={pillClass(item.active)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
