import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto my-12 max-w-md rounded-3xl border border-border bg-surface p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        Page introuvable
      </h1>
      <p className="mt-2 text-sm text-muted">
        Cette page n&apos;existe pas ou a été déplacée.
      </p>
      <Link
        href="/"
        className={cn(buttonVariants({ variant: "primary", size: "md" }), "mt-6")}
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
