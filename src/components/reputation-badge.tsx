import { REPUTATIONS, type ReputationLevel, type ReputationTone } from "@/lib/reputation";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<ReputationTone, string> = {
  neutral: "border-border text-muted",
  warm: "border-input-border bg-surface-muted text-foreground",
  hot: "border-hot/40 text-hot",
};

/** Niveau du membre, à côté de son pseudo. Jamais de score affiché. */
export function ReputationBadge({ level, className }: { level: ReputationLevel; className?: string }) {
  const { label, tone } = REPUTATIONS[level];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none",
        TONE_CLASSES[tone],
        className
      )}
    >
      <span className="sr-only">Niveau : </span>
      {label}
    </span>
  );
}
