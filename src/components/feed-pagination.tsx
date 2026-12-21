import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildFeedHref, type FeedFilters } from "@/lib/feed-filters";
import { cn } from "@/lib/utils";

type PageItem = number | "ellipsis-start" | "ellipsis-end";

function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  const items: PageItem[] = [1];
  if (start > 2) items.push("ellipsis-start");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < total - 1) items.push("ellipsis-end");
  items.push(total);
  return items;
}

const itemClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-9 sm:min-w-9";

export function FeedPagination({
  filters,
  currentPage,
  totalPages,
}: {
  filters: FeedFilters;
  currentPage: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;
  const idleClass =
    "border border-input-border bg-surface text-foreground hover:border-foreground/40";
  const disabledClass = "border border-border text-muted/60";

  return (
    <nav aria-label="Pagination" className="flex justify-center pt-2">
      <ul className="flex flex-wrap items-center justify-center gap-1.5">
        <li>
          {hasPrev ? (
            <Link
              href={buildFeedHref(filters, { page: currentPage - 1 })}
              aria-label="Page précédente"
              className={cn(itemClass, idleClass)}
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Préc.</span>
            </Link>
          ) : (
            <span aria-disabled="true" className={cn(itemClass, disabledClass)}>
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Préc.</span>
            </span>
          )}
        </li>

        {getPageItems(currentPage, totalPages).map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <Link
                href={buildFeedHref(filters, { page: item })}
                aria-label={`Page ${item}`}
                aria-current={item === currentPage ? "page" : undefined}
                className={cn(
                  itemClass,
                  item === currentPage
                    ? "border border-foreground bg-foreground text-surface"
                    : idleClass
                )}
              >
                {item}
              </Link>
            </li>
          ) : (
            <li key={item} aria-hidden="true" className="px-1 text-xs text-muted">
              …
            </li>
          )
        )}

        <li>
          {hasNext ? (
            <Link
              href={buildFeedHref(filters, { page: currentPage + 1 })}
              aria-label="Page suivante"
              className={cn(itemClass, idleClass)}
            >
              <span className="hidden sm:inline">Suiv.</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : (
            <span aria-disabled="true" className={cn(itemClass, disabledClass)}>
              <span className="hidden sm:inline">Suiv.</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
