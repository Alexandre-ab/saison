import Link from "next/link";
import { LogOut } from "lucide-react";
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
          {user ? (
            <>
              <div
                className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3"
                title={user.email}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground">
                  {initial}
                </span>
                <span className="max-w-[110px] truncate text-xs font-medium text-foreground">
                  {user.name}
                </span>
              </div>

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
            <>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Connexion
              </Link>
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: "primary", size: "sm" }),
                  "hidden sm:inline-flex"
                )}
              >
                S&apos;inscrire
              </Link>
            </>
          )}

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
