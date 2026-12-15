import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { signOut } from "@/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth-helpers";
import { cn } from "@/lib/utils";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const initial = user?.name.charAt(0).toUpperCase() ?? "";

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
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
          <Link
            href="/deals/new"
            className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Publier</span>
          </Link>

          {user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-border bg-surface p-1 transition-colors hover:border-foreground/30 sm:pr-3"
                title="Mon profil"
                aria-label="Accéder à mon profil"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground sm:h-6 sm:w-6">
                  {initial}
                </span>
                <span className="hidden max-w-[110px] truncate text-xs font-medium text-foreground sm:inline">
                  {user.name}
                </span>
              </Link>

              <form action={handleSignOut}>
                <button
                  type="submit"
                  className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
                  aria-label="Se déconnecter"
                  title="Se déconnecter"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Connexion
            </Link>
          )}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
