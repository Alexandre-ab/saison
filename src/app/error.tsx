"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-12 max-w-md rounded-3xl border border-border bg-surface p-10 text-center">
      <h1 className="text-xl font-bold tracking-tight">
        Oups, une erreur est survenue
      </h1>
      <p className="mt-2 text-sm text-muted">
        Impossible de charger cette page pour le moment.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button type="button" onClick={reset}>
          Réessayer
        </Button>
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "outline", size: "md" }))}
        >
          Accueil
        </Link>
      </div>
    </div>
  );
}
