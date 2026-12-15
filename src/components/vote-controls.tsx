"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Snowflake } from "lucide-react";
import { TemperatureOrb } from "@/components/temperature-orb";
import { getTemperatureTier } from "@/lib/deals";
import { type VoteValue } from "@/lib/vote-schemas";
import { cn } from "@/lib/utils";

interface VoteControlsProps {
  dealId: string;
  initialTemperature: number;
  initialUserVote: VoteValue | null;
  isAuthenticated: boolean;
  isExpired: boolean;
}

export function VoteControls({
  dealId,
  initialTemperature,
  initialUserVote,
  isAuthenticated,
  isExpired,
}: VoteControlsProps) {
  const router = useRouter();
  const inFlightRef = useRef(false);
  const [temperature, setTemperature] = useState(initialTemperature);
  const [userVote, setUserVote] = useState<VoteValue | null>(initialUserVote);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tier = getTemperatureTier(temperature);

  async function submitVote(value: VoteValue) {
    if (isExpired || inFlightRef.current) return;

    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`);
      return;
    }

    inFlightRef.current = true;
    setPending(true);
    setError(null);

    try {
      const res = await fetch(`/api/deals/${dealId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });

      const data = (await res.json()) as {
        temperature?: number;
        userVote?: VoteValue | null;
        error?: string;
      };

      if (!res.ok || typeof data.temperature !== "number") {
        setError(data.error ?? "Impossible d'enregistrer ton vote.");
        if (res.status === 409) router.refresh();
        return;
      }

      setTemperature(data.temperature);
      setUserVote(data.userVote ?? null);
      router.refresh();
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div
        aria-busy={pending}
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3"
      >
        <div className="flex items-center gap-2.5">
          <TemperatureOrb score={temperature} />
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Ressenti communauté
            </p>
            <p className="text-sm font-semibold text-foreground">{tier.label}</p>
          </div>
        </div>

        {!isExpired && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => submitVote(-1)}
              aria-pressed={userVote === -1}
              aria-label="Voter froid"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer",
                userVote === -1
                  ? "border-cold/50 bg-cold/15 text-cold"
                  : "border-border bg-surface text-muted hover:border-cold/40 hover:text-cold"
              )}
            >
              <Snowflake className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Froid</span>
            </button>

            <button
              type="button"
              disabled={pending}
              onClick={() => submitVote(1)}
              aria-pressed={userVote === 1}
              aria-label="Voter chaud"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer",
                userVote === 1
                  ? "border-hot/50 bg-hot/15 text-hot"
                  : "border-border bg-surface text-muted hover:border-hot/40 hover:text-hot"
              )}
            >
              <Flame
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                fill={userVote === 1 ? "currentColor" : "none"}
              />
              <span>Chaud</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-hot">
          {error}
        </p>
      )}
    </div>
  );
}
