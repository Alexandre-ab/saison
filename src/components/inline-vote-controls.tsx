"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Snowflake } from "lucide-react";
import { TemperatureOrb } from "@/components/temperature-orb";
import { type VoteValue } from "@/lib/vote-schemas";
import { cn } from "@/lib/utils";

interface InlineVoteControlsProps {
  dealId: string;
  initialTemperature: number;
  initialUserVote: VoteValue | null;
  isAuthenticated: boolean;
  isExpired: boolean;
  variant?: "compact" | "row";
  showOrb?: boolean;
  callbackUrl?: string;
  /** Si fourni, le parent met l'affichage à jour lui-même : la page n'est pas rechargée après un vote. */
  onTemperatureChange?: (dealId: string, temperature: number) => void;
  className?: string;
}

// Bouton 36px (32px desktop) + zone tactile étendue à 44px via ::after
const voteButtonClass =
  "relative inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border text-xs font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out after:absolute after:-inset-1 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer motion-reduce:transform-none sm:h-8 sm:min-w-8 sm:after:inset-0";

export function InlineVoteControls({
  dealId,
  initialTemperature,
  initialUserVote,
  isAuthenticated,
  isExpired,
  variant = "compact",
  showOrb = true,
  callbackUrl = "/",
  onTemperatureChange,
  className,
}: InlineVoteControlsProps) {
  const router = useRouter();
  const inFlightRef = useRef(false);
  const [temperature, setTemperature] = useState(initialTemperature);
  const [userVote, setUserVote] = useState<VoteValue | null>(initialUserVote);
  const [syncedTemperature, setSyncedTemperature] = useState(initialTemperature);
  const [syncedUserVote, setSyncedUserVote] = useState(initialUserVote);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  // Séparément : une nouvelle température après un vote ne doit pas rétablir l'ancien `initialUserVote`
  if (syncedTemperature !== initialTemperature) {
    setSyncedTemperature(initialTemperature);
    setTemperature(initialTemperature);
  }
  if (syncedUserVote !== initialUserVote) {
    setSyncedUserVote(initialUserVote);
    setUserVote(initialUserVote);
  }

  const orb = showOrb ? <TemperatureOrb score={temperature} /> : null;

  if (isExpired) {
    return orb ?? (
      <span className={cn("text-[11px] text-muted sm:text-xs", className)}>
        Votes clos
      </span>
    );
  }

  async function submitVote(value: VoteValue) {
    if (inFlightRef.current) return;

    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
      return;
    }

    inFlightRef.current = true;
    setPending(true);
    setStatus("");

    try {
      const res = await fetch(`/api/deals/${dealId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (res.status === 403) {
        // Adresse non vérifiée : le profil propose de renvoyer le lien
        router.push("/profile");
        return;
      }
      const data = (await res.json()) as {
        temperature?: number;
        userVote?: VoteValue | null;
        error?: string;
      };

      if (!res.ok || typeof data.temperature !== "number") {
        setStatus(data.error ?? "Impossible d'enregistrer ton vote.");
        return;
      }

      setTemperature(data.temperature);
      setUserVote(data.userVote ?? null);
      setStatus("Vote enregistré.");
      if (onTemperatureChange) onTemperatureChange(dealId, data.temperature);
      else router.refresh();
    } catch {
      setStatus("Erreur réseau. Réessaie.");
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }

  const withLabel = variant === "row";

  return (
    <div
      aria-busy={pending}
      className={cn("flex items-center gap-2", className)}
    >
      {orb}

      <button
        type="button"
        disabled={pending}
        onClick={() => submitVote(-1)}
        aria-pressed={userVote === -1}
        aria-label="Voter froid"
        title="Froid"
        className={cn(
          voteButtonClass,
          withLabel && "sm:px-2.5",
          userVote === -1
            ? "border-cold bg-cold text-surface"
            : "border-input-border bg-surface text-muted hover:border-cold hover:text-cold"
        )}
      >
        <Snowflake className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {withLabel && <span className="hidden sm:inline">Froid</span>}
      </button>

      <button
        type="button"
        disabled={pending}
        onClick={() => submitVote(1)}
        aria-pressed={userVote === 1}
        aria-label="Voter chaud"
        title="Chaud"
        className={cn(
          voteButtonClass,
          withLabel && "sm:px-2.5",
          userVote === 1
            ? "border-hot bg-hot text-surface"
            : "border-input-border bg-surface text-muted hover:border-hot hover:text-hot"
        )}
      >
        <Flame
          className="h-3.5 w-3.5"
          strokeWidth={1.75}
          fill={userVote === 1 ? "currentColor" : "none"}
          aria-hidden="true"
        />
        {withLabel && <span className="hidden sm:inline">Chaud</span>}
      </button>

      <span aria-live="polite" className="sr-only">
        {status}
      </span>
    </div>
  );
}
