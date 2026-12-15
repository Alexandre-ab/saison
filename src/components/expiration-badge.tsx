import { Clock } from "lucide-react";
import { type ExpirationInfo } from "@/lib/deals";
import { cn } from "@/lib/utils";

export function ExpirationBadge({
  expiration,
  className,
}: {
  expiration: ExpirationInfo;
  className?: string;
}) {
  if (!expiration.label) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] sm:text-xs",
        expiration.isUrgent ? "font-medium text-hot" : "text-muted",
        className
      )}
    >
      <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
      <span className="truncate">{expiration.label}</span>
    </span>
  );
}
