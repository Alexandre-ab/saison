import Link from "next/link";
import { CATEGORIES, type CategoryValue } from "@/lib/deals";
import { cn } from "@/lib/utils";

export function CategoryPills({
  activeCategory,
}: {
  activeCategory?: CategoryValue;
}) {
  const pillBase =
    "shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors";

  return (
    <nav
      aria-label="Catégories"
      className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <Link
        href="/"
        className={cn(
          pillBase,
          !activeCategory
            ? "border-foreground bg-foreground text-surface"
            : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground"
        )}
      >
        Tout
      </Link>

      {CATEGORIES.map((category) => {
        const isActive = activeCategory === category.value;
        return (
          <Link
            key={category.value}
            href={`/?category=${category.value}`}
            className={cn(
              pillBase,
              isActive
                ? "border-foreground bg-foreground text-surface"
                : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground"
            )}
          >
            {category.label}
          </Link>
        );
      })}
    </nav>
  );
}
