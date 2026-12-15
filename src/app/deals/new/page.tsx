import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewDealForm } from "@/components/new-deal-form";
import { requireUserForPage } from "@/lib/auth-helpers";

export default async function NewDealPage() {
  await requireUserForPage("/deals/new");

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Retour aux deals
        </Link>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Publier un bon plan
        </h1>
        <p className="text-sm text-muted">
          Partage une promo mode trouvée en ligne avec la communauté.
        </p>
      </div>

      <NewDealForm />
    </div>
  );
}
