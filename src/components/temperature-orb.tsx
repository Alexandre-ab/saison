import { getTemperatureTier } from "@/lib/deals";
import { cn } from "@/lib/utils";

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TemperatureOrb({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const tier = getTemperatureTier(score);
  const dashOffset = CIRCUMFERENCE * (1 - tier.fillRatio);

  const ringColor =
    tier.tone === "cold"
      ? "stroke-cold"
      : tier.tone === "neutral"
        ? "stroke-border"
        : "stroke-hot";

  return (
    <span
      title={tier.label}
      aria-label={`Température : ${tier.label}`}
      className={cn(
        "relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface/92 shadow-sm backdrop-blur-sm transition-transform duration-200 group-hover:scale-105",
        tier.tone === "hot" && "ring-2 ring-hot/25",
        tier.tone === "cold" && "ring-1 ring-cold/20",
        className
      )}
    >
      <svg
        viewBox="0 0 36 36"
        className="absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="18"
          cy="18"
          r={RADIUS}
          fill="none"
          strokeWidth="2.5"
          className="stroke-border/80"
        />
        {tier.fillRatio > 0 && (
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={ringColor}
          />
        )}
      </svg>

      <span className="relative text-sm leading-none select-none" aria-hidden="true">
        {tier.emoji}
      </span>
    </span>
  );
}
