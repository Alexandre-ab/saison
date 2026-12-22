"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LayoutGrid, List, Ruler, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildAlertHref } from "@/lib/alerts";
import {
  SORT_OPTIONS,
  buildFeedHref,
  countActiveSecondaryFilters,
  parseOptionalPrice,
  type FeedFilters,
  type SortOption,
  type ViewMode,
} from "@/lib/feed-filters";
import { formatMySizesLabel } from "@/lib/user-sizes";
import { cn } from "@/lib/utils";

const VIEW_OPTIONS = [
  { value: "grid", label: "Vue grille", Icon: LayoutGrid },
  { value: "list", label: "Vue liste", Icon: List },
] as const;

interface FeedToolbarProps {
  filters: FeedFilters;
  availableBrands: string[];
  availableSizes: string[];
  /** Tailles du profil, vide si aucune n'est enregistrée ou si le visiteur n'est pas connecté. */
  userSizes: string[];
}

function SearchForm({
  filters,
  initialQuery,
}: {
  filters: FeedFilters;
  initialQuery: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialQuery);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(buildFeedHref(filters, { q: search.trim() || undefined }));
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex-1 lg:max-w-md">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <Input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Rechercher une marque, pièce, code…"
        aria-label="Rechercher un bon plan"
        className="rounded-full bg-surface pl-10 pr-11"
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
          className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

export function FeedToolbar({
  filters,
  availableBrands,
  availableSizes,
  userSizes,
}: FeedToolbarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingSort, setPendingSort] = useState<SortOption | null>(null);
  const [pendingView, setPendingView] = useState<ViewMode | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [brand, setBrand] = useState(filters.brand ?? "");
  const [size, setSize] = useState(filters.size ?? "");
  const [minPrice, setMinPrice] = useState(
    filters.minPrice !== undefined ? String(filters.minPrice) : ""
  );
  const [maxPrice, setMaxPrice] = useState(
    filters.maxPrice !== undefined ? String(filters.maxPrice) : ""
  );

  const activeSort: SortOption =
    isPending && pendingSort ? pendingSort : filters.sort;
  const activeView: ViewMode =
    isPending && pendingView ? pendingView : filters.view;
  // Une taille choisie à la main remplace celles du profil
  const showMySizes = userSizes.length > 0 && !filters.size;
  const mySizesActive = filters.mySizes !== false;
  const activeCount = countActiveSecondaryFilters(filters);

  // Indicateur de tri 100 % GPU (clip-path uniquement, zéro reflow)
  const groupRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Partial<Record<SortOption, HTMLButtonElement | null>>>(
    {}
  );
  const hasMeasuredRef = useRef(false);

  const positionIndicator = useCallback(
    (sortValue: SortOption, animate: boolean) => {
      const group = groupRef.current;
      const activeEl = tabRefs.current[sortValue];
      const indicator = indicatorRef.current;
      if (!group || !activeEl || !indicator) return;

      const left = Math.max(0, activeEl.offsetLeft - 4);
      const innerWidth = group.clientWidth - 8;
      const right = Math.max(0, innerWidth - left - activeEl.offsetWidth);

      indicator.style.transition = animate
        ? "clip-path 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease-out"
        : "none";
      indicator.style.clipPath = `inset(0px ${right}px 0px ${left}px round 9999px)`;
      indicator.style.opacity = "1";
    },
    []
  );

  useLayoutEffect(() => {
    positionIndicator(activeSort, hasMeasuredRef.current);
    hasMeasuredRef.current = true;
  }, [activeSort, positionIndicator]);

  useLayoutEffect(() => {
    const onResize = () => positionIndicator(activeSort, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeSort, positionIndicator]);

  function handleSortSelect(nextSort: SortOption) {
    if (nextSort === activeSort) return;
    setPendingSort(nextSort);
    startTransition(() => {
      router.push(buildFeedHref(filters, { sort: nextSort }));
    });
  }

  function handleViewSelect(nextView: ViewMode) {
    if (nextView === activeView) return;
    setPendingView(nextView);
    startTransition(() => {
      router.push(buildFeedHref(filters, { view: nextView }), { scroll: false });
    });
  }

  function handleToggleMySizes() {
    startTransition(() => {
      router.push(
        buildFeedHref(filters, { mySizes: mySizesActive ? false : undefined }),
        { scroll: false }
      );
    });
  }

  function handleToggleFilters() {
    setFiltersOpen((prev) => {
      if (!prev) {
        setBrand(filters.brand ?? "");
        setSize(filters.size ?? "");
        setMinPrice(filters.minPrice !== undefined ? String(filters.minPrice) : "");
        setMaxPrice(filters.maxPrice !== undefined ? String(filters.maxPrice) : "");
      }
      return !prev;
    });
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setFiltersOpen(false);
      filterButtonRef.current?.focus();
    }
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(() => {
      router.push(
        buildFeedHref(filters, {
          brand: brand || undefined,
          size: size || undefined,
          minPrice: parseOptionalPrice(minPrice),
          maxPrice: parseOptionalPrice(maxPrice),
        })
      );
    });
    setFiltersOpen(false);
  }

  function handleResetFilters() {
    setBrand("");
    setSize("");
    setMinPrice("");
    setMaxPrice("");
    startTransition(() => {
      router.push(
        buildFeedHref(filters, {
          brand: undefined,
          size: undefined,
          minPrice: undefined,
          maxPrice: undefined,
        })
      );
    });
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

  const alertHref = buildAlertHref(filters);

  return (
    <div aria-busy={isPending}>
      {/* Ligne principale : recherche + tri coulissant + bouton filtres */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <SearchForm
          key={filters.q ?? ""}
          filters={filters}
          initialQuery={filters.q ?? ""}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
          <div
            ref={groupRef}
            role="group"
            aria-label="Trier les bons plans"
            className="relative inline-flex items-center rounded-full border border-input-border bg-surface p-1"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full bg-foreground opacity-0"
            />
            {SORT_OPTIONS.map((option) => {
              const active = activeSort === option.value;
              return (
                <button
                  key={option.value}
                  ref={(el) => {
                    tabRefs.current[option.value] = el;
                  }}
                  type="button"
                  onClick={() => handleSortSelect(option.value)}
                  aria-pressed={active}
                  className={cn(
                    "relative z-10 min-h-11 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 cursor-pointer sm:min-h-7 sm:py-1",
                    active ? "text-surface" : "text-muted hover:text-foreground"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Affichage"
            className="inline-flex items-center rounded-full border border-input-border bg-surface p-1"
          >
            {VIEW_OPTIONS.map(({ value, label, Icon }) => {
              const active = activeView === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleViewSelect(value)}
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  className={cn(
                    "inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 cursor-pointer sm:h-7 sm:w-8",
                    active
                      ? "bg-foreground text-surface"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <button
            ref={filterButtonRef}
            type="button"
            onClick={handleToggleFilters}
            aria-expanded={filtersOpen}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:h-9 sm:px-3.5",
              filtersOpen || activeCount > 0
                ? "border-foreground bg-foreground text-surface"
                : "border-input-border bg-surface text-foreground hover:border-foreground/40"
            )}
          >
            <SlidersHorizontal
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150 ease-out",
                filtersOpen && "rotate-90"
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Filtres</span>
            {activeCount > 0 && (
              <span className="rounded-full bg-surface/20 px-1.5 py-0.5 text-[11px] font-semibold leading-none">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filtre automatique sur les tailles du profil */}
      {showMySizes && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3">
          <button
            type="button"
            onClick={handleToggleMySizes}
            aria-pressed={mySizesActive}
            title={`Tes tailles : ${userSizes.join(", ")}`}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:min-h-9 sm:px-3.5",
              mySizesActive
                ? "border-foreground bg-foreground text-surface"
                : "border-input-border bg-surface text-muted hover:border-foreground/40 hover:text-foreground"
            )}
          >
            <Ruler className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            {formatMySizesLabel(userSizes)}
          </button>
          <Link
            href="/profile#tailles"
            className="inline-flex min-h-11 items-center px-1 text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-9"
          >
            Modifier mes tailles
          </Link>
        </div>
      )}

      {/* Retour discret pendant le chargement d'un tri/filtre */}
      <div aria-live="polite" className="sr-only">
        {isPending ? "Mise à jour des résultats…" : ""}
      </div>

      {/* Panneau pliable de filtres (100 % GPU transform + opacity, Escape ferme) */}
      {filtersOpen && (
        <form
          onSubmit={handleApplyFilters}
          onKeyDown={handlePanelKeyDown}
          className="animate-panel-in mt-3 grid grid-cols-1 gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="filter-brand" className="text-xs font-medium text-muted">
              Marque
            </label>
            <select
              id="filter-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="h-11 w-full rounded-xl border border-input-border bg-background px-3 text-base text-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-10 sm:text-sm"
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
              className="h-11 w-full rounded-xl border border-input-border bg-background px-3 text-base text-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-10 sm:text-sm"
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
            <Button type="submit" size="md" className="flex-1">
              Appliquer
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleResetFilters}
            >
              Effacer
            </Button>
          </div>
        </form>
      )}

      {/* Puces de filtres actifs amovibles + alerte sur la recherche en cours */}
      {(activeChips.length > 0 || alertHref) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-input-border bg-surface px-3 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-7"
            >
              <span>{chip.label}</span>
              <X className="h-3.5 w-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
            </Link>
          ))}
          {activeChips.length > 0 && (
            <Link
              href="/"
              className="px-1 py-1.5 text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
            >
              Tout réinitialiser
            </Link>
          )}
          {alertHref && (
            <Link
              href={alertHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-9"
            >
              <Bell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Créer une alerte
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
