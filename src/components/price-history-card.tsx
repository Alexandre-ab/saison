import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatPriceEur, formatShortDate } from "@/lib/deals";
import {
  computeSparklinePoints,
  MIN_PRICE_POINTS_FOR_BADGE,
  PRICE_BADGE_LABELS,
  type PriceHistory,
} from "@/lib/price-history";

const WIDTH = 320;
const HEIGHT = 72;
const PADDING = 6;
/** Au-delà, les points se chevauchent : seul le dernier relevé reste marqué. */
const MAX_VISIBLE_DOTS = 16;

export function VerifiedPriceBadge() {
  return (
    <Badge variant="subtle" className="gap-1 py-1">
      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      {PRICE_BADGE_LABELS.verified}
    </Badge>
  );
}

function PriceSparkline({ history }: { history: PriceHistory }) {
  const { recentPoints, minPriceCents, maxPriceCents } = history;
  const first = recentPoints[0];
  const last = recentPoints.at(-1);
  if (!first || !last || minPriceCents === null || maxPriceCents === null) return null;

  const coords = computeSparklinePoints(recentPoints, WIDTH, HEIGHT, PADDING);
  const label =
    `Historique de prix du ${formatShortDate(first.recordedAt)} au ${formatShortDate(last.recordedAt)} : ` +
    `${recentPoints.length} relevés, plus bas ${formatPriceEur(minPriceCents)}, ` +
    `plus haut ${formatPriceEur(maxPriceCents)}, dernier relevé ${formatPriceEur(last.priceCents)}.`;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={label}
      className="h-auto w-full text-foreground"
    >
      <polyline
        points={coords.map(({ x, y }) => `${x},${y}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {recentPoints.map((point, index) => {
        const isLast = index === recentPoints.length - 1;
        if (!isLast && recentPoints.length > MAX_VISIBLE_DOTS) return null;
        return (
          <circle
            key={index}
            cx={coords[index]?.x}
            cy={coords[index]?.y}
            r={isLast ? 4 : 2.5}
            fill="currentColor"
            className="stroke-surface"
            strokeWidth={1.5}
          >
            <title>{`${formatShortDate(point.recordedAt)} : ${formatPriceEur(point.priceCents)}`}</title>
          </circle>
        );
      })}
    </svg>
  );
}

/** Historique des 30 derniers jours : graphique dès 2 relevés, sinon une simple mention. */
export function PriceHistoryCard({ history }: { history: PriceHistory }) {
  const { status, badgeLabel, minPriceCents, maxPriceCents, pointsCount } = history;
  const hasChart = pointsCount >= MIN_PRICE_POINTS_FOR_BADGE;

  return (
    <section aria-labelledby="price-history-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="price-history-title"
          className="text-xs font-medium uppercase tracking-wider text-muted"
        >
          Prix sur 30 jours
        </h2>
        {status === "verified" ? (
          <VerifiedPriceBadge />
        ) : (
          <Badge variant="subtle" className="py-1 font-medium">
            {badgeLabel}
          </Badge>
        )}
      </div>

      {hasChart && minPriceCents !== null && maxPriceCents !== null ? (
        <>
          <PriceSparkline history={history} />
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>
              Plus bas 30 j :{" "}
              <strong className="font-semibold text-foreground">
                {formatPriceEur(minPriceCents)}
              </strong>
            </span>
            <span>Plus haut : {formatPriceEur(maxPriceCents)}</span>
            <span>{pointsCount} relevés</span>
          </p>
        </>
      ) : (
        <p className="text-xs leading-relaxed text-muted">
          {pointsCount === 0 ? "Aucun relevé" : "Un seul relevé"} pour l&apos;instant.
          L&apos;historique s&apos;enrichit à chaque nouveau relevé de prix.
        </p>
      )}
    </section>
  );
}
