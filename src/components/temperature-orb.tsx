import { Flame, Snowflake, Sparkles } from "lucide-react";
import { getTemperatureTier } from "@/lib/deals";
import { cn } from "@/lib/utils";

const RADIUS = 14;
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

  const toneStyle =
    tier.tone === "cold"
      ? { ring: "stroke-cold", icon: "text-cold" }
      : tier.tone === "neutral"
        ? { ring: "stroke-border", icon: "text-muted" }
        : tier.tone === "mild"
          ? { ring: "stroke-hot/80", icon: "text-hot" }
          : { ring: "stroke-hot", icon: "text-hot" };

  return (
    <span
      role="img"
      title={tier.label}
      aria-label={`Ressenti : ${tier.label}`}
      className={cn(
        "relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface/85 shadow-[0_1px_4px_rgba(30,26,22,0.06)] backdrop-blur-md transition-transform duration-150 ease-out group-hover:scale-105 motion-reduce:transform-none",
        className
      )}
    >
      <svg
        viewBox="0 0 32 32"
        className="absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="16"
          cy="16"
          r={RADIUS}
          fill="none"
          strokeWidth="1.4"
          className="stroke-foreground/15"
        />
        {tier.fillRatio > 0 && (
          <circle
            cx="16"
            cy="16"
            r={RADIUS}
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={toneStyle.ring}
          />
        )}
      </svg>

      {tier.icon === "flame" && (
        <Flame
          className={cn("relative h-3.5 w-3.5", toneStyle.icon)}
          strokeWidth={1.75}
          fill={tier.filled ? "currentColor" : "none"}
          aria-hidden="true"
        />
      )}
      {tier.icon === "sparkle" && (
        <Sparkles
          className={cn("relative h-3.5 w-3.5", toneStyle.icon)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
      {tier.icon === "snowflake" && (
        <Snowflake
          className={cn("relative h-3.5 w-3.5", toneStyle.icon)}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
