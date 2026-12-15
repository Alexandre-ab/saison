import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function DealNotFound() {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-border bg-surface p-10 text-center">
      <h1 className="text-xl font-bold tracking-tight">Deal introuvable</h1>
      <p className="mt-2 text-sm text-muted">
        Cette offre n&apos;existe pas ou a été supprimée.
      </p>
      <Link
        href="/"
        className={cn(buttonVariants({ variant: "primary", size: "md" }), "mt-6")}
      >
        Retour aux deals
      </Link>
    </div>
  );
}
