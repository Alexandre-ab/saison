import Link from "next/link";
import { LogOut, Plus, ShieldCheck } from "lucide-react";
import { signOut } from "@/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { getAdminUser } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth-helpers";
import { cn } from "@/lib/utils";

export async function SiteHeader() {
  const [user, admin] = await Promise.all([getCurrentUser(), getAdminUser()]);
  const initial = user?.name.charAt(0).toUpperCase() ?? "";

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Saison — accueil"
          className="group flex min-w-0 items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-bold tracking-tight text-surface transition-transform duration-150 ease-out group-hover:scale-105 motion-reduce:transform-none"
          >
            S
          </span>
          {/* Le lien Admin ajoute une icône : on masque le nom sous 400px pour tenir en 320px */}
          <div className={cn("min-w-0 flex-col", admin ? "hidden min-[400px]:flex" : "flex")}>
            <span className="truncate text-base font-bold leading-none tracking-tight">
              Saison
            </span>
            <span className="mt-0.5 hidden text-[11px] text-muted sm:block">
              Bons plans mode &amp; sneakers
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/deals/new"
            aria-label="Publier un bon plan"
            className={cn(
              buttonVariants({ variant: "primary", size: "icon" }),
              "sm:h-9 sm:w-auto sm:px-3.5 sm:text-xs"
            )}
          >
            <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Publier</span>
          </Link>

          {user ? (
            <>
              {admin && (
                <Link
                  href="/admin"
                  aria-label="Administration"
                  title="Administration"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "lg:w-auto lg:px-3 lg:text-xs"
                  )}
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden lg:inline">Admin</span>
                </Link>
              )}
              <Link
                href="/profile"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-input-border bg-surface transition-colors duration-150 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-9 sm:w-auto sm:gap-2 sm:py-1 sm:pl-1.5 sm:pr-3"
                title="Mon profil"
                aria-label={`Accéder au profil de ${user.name}`}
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
                  <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
