import { formatPriceEur, type DealPricing } from "@/lib/deals";
import { cn } from "@/lib/utils";

/** Prix barré et sa nature (infobulle + lecteurs d'écran) ; rien sans baisse de prix. */
export function ReferencePrice({
  pricing,
  className,
}: {
  pricing: DealPricing;
  className?: string;
}) {
  if (pricing.savingsCents <= 0) return null;
  return (
    <span title={pricing.referenceLabel} className={cn("text-muted line-through", className)}>
      <span className="sr-only">{pricing.referenceLabel} : </span>
      {formatPriceEur(pricing.referencePriceCents)}
    </span>
  );
}
