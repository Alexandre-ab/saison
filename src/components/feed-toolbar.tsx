"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SORT_OPTIONS,
  buildFeedHref,
  countActiveSecondaryFilters,
  parseOptionalPrice,
  type FeedFilters,
} from "@/lib/feed-filters";
import { cn } from "@/lib/utils";

interface FeedToolbarProps {
  filters: FeedFilters;
  availableBrands: string[];
  availableSizes: string[];
}

export function FeedToolbar({
  filters,
  availableBrands,
  availableSizes,
}: FeedToolbarProps) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [brand, setBrand] = useState(filters.brand ?? "");
  const [size, setSize] = useState(filters.size ?? "");
  const [minPrice, setMinPrice] = useState(
    filters.minPrice !== undefined ? String(filters.minPrice) : ""
  );
  const [maxPrice, setMaxPrice] = useState(
    filters.maxPrice !== undefined ? String(filters.maxPrice) : ""
  );

  const activeCount = countActiveSecondaryFilters(filters);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(buildFeedHref(filters, { q: search.trim() || undefined }));
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(
      buildFeedHref(filters, {
        brand: brand || undefined,
        size: size || undefined,
        minPrice: parseOptionalPrice(minPrice),
        maxPrice: parseOptionalPrice(maxPrice),
        q: search.trim() || undefined,
      })
    );
    setFiltersOpen(false);
  }

  function handleResetFilters() {
    setBrand("");
    setSize("");
    setMinPrice("");
    setMaxPrice("");
    router.push(
      buildFeedHref(filters, {
        brand: undefined,
        size: undefined,
        minPrice: undefined,
        maxPrice: undefined,
      })
    );
    setFiltersOpen(false);
  }

  const activeChips: Array<{ label: string; href: string }> = [];
  if (filters.q) {
    activeChips.push({
      label: `« ${filters.q} »`,
      href: buildFeedHref(filters, { q: undefined }),
    });
  }
  if (filters.brand) {
    activeChips.push({
      label: filters.brand,
      href: buildFeedHref(filters, { brand: undefined }),
    });
  }
  if (filters.size) {
    activeChips.push({
      label: `Taille ${filters.size}`,
      href: buildFeedHref(filters, { size: undefined }),
    });
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceLabel =
      filters.minPrice !== undefined && filters.maxPrice !== undefined
        ? `${filters.minPrice} € – ${filters.maxPrice} €`
        : filters.minPrice !== undefined
          ? `≥ ${filters.minPrice} €`
          : `≤ ${filters.maxPrice} €`;

    activeChips.push({
      label: priceLabel,
      href: buildFeedHref(filters, { minPrice: undefined, maxPrice: undefined }),
    });
  }

  return (
    <div className="space-y-3">
      {/* Ligne principale : recherche + tri + bouton filtres */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 lg:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            strokeWidth={1.75}
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une marque, pièce, code..."
            aria-label="Rechercher un deal"
            className="h-10 rounded-full bg-surface pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                if (filters.q) {
                  router.push(buildFeedHref(filters, { q: undefined }));
                }
              }}
              aria-label="Effacer la recherche"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
          {/* Tri Hot / Nouveaux / Expire bientôt */}
          <div
            role="group"
            aria-label="Trier les deals"
            className="inline-flex rounded-full border border-border bg-surface p-1"
          >
            {SORT_OPTIONS.map((option) => {
              const active = filters.sort === option.value;
              return (
                <Link
                  key={option.value}
                  href={buildFeedHref(filters, { sort: option.value })}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "bg-foreground text-surface"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {option.label}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors cursor-pointer",
              filtersOpen || activeCount > 0
                ? "border-foreground bg-foreground text-surface"
                : "border-border bg-surface text-foreground hover:border-foreground/30"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Filtres</span>
            {activeCount > 0 && (
              <span className="rounded-full bg-surface/20 px-1.5 py-0.2 text-[11px] font-semibold">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Panneau pliable de filtres */}
      {filtersOpen && (
        <form
          onSubmit={handleApplyFilters}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="filter-brand" className="text-xs font-medium text-muted">
              Marque
            </label>
            <select
              id="filter-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:border-foreground/40 focus-visible:outline-none"
            >
              <option value="">Toutes les marques</option>
              {availableBrands.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="filter-size" className="text-xs font-medium text-muted">
              Taille
            </label>
            <select
              id="filter-size"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:border-foreground/40 focus-visible:outline-none"
            >
              <option value="">Toutes les tailles</option>
              {availableSizes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label htmlFor="filter-min" className="text-xs font-medium text-muted">
                Prix min (€)
              </label>
              <Input
                id="filter-min"
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="filter-max" className="text-xs font-medium text-muted">
                Prix max (€)
              </label>
              <Input
                id="filter-max"
                type="number"
                min="0"
                step="1"
                placeholder="500"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" className="h-10 flex-1">
              Appliquer
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="h-10"
            >
              Effacer
            </Button>
          </div>
        </form>
      )}

      {/* Puces de filtres actifs amovibles */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground/30"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3 text-muted" strokeWidth={2} />
            </Link>
          ))}
          <Link
            href="/"
            className="text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground"
          >
            Tout réinitialiser
          </Link>
        </div>
      )}
    </div>
  );
}
