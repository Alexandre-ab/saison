import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-xs font-bold tracking-tight text-surface transition-transform duration-200 group-hover:scale-105">
            DD
          </span>
          <div className="flex flex-col">
            <span className="text-base font-bold leading-none tracking-tight">
              Drip Deals
            </span>
            <span className="mt-0.5 hidden text-[11px] text-muted sm:block">
              Bons plans mode &amp; sneakers
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
