"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  dealId: string;
  initialFavorited: boolean;
  isAuthenticated: boolean;
  variant?: "icon" | "pill";
  className?: string;
}

export function FavoriteButton({
  dealId,
  initialFavorited,
  isAuthenticated,
  variant = "icon",
  className,
}: FavoriteButtonProps) {
  const router = useRouter();
  const inFlightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function triggerSaveAnimation() {
    if (timerRef.current) clearTimeout(timerRef.current);
    setJustSaved(true);
    timerRef.current = setTimeout(() => setJustSaved(false), 360);
  }

  async function toggleFavorite() {
    if (inFlightRef.current) return;

    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`);
      return;
    }

    inFlightRef.current = true;
    setPending(true);
    setStatusMessage("");

    try {
      const res = await fetch(`/api/deals/${dealId}/favorite`, {
        method: "POST",
      });
      if (!res.ok) {
        setStatusMessage("Impossible de mettre à jour tes favoris, réessaie.");
        return;
      }

      const data = (await res.json()) as { favorited?: boolean };
      if (typeof data.favorited === "boolean") {
        setFavorited(data.favorited);
        if (data.favorited) {
          triggerSaveAnimation();
        }
        setStatusMessage(
          data.favorited ? "Ajouté aux favoris." : "Retiré des favoris."
        );
        router.refresh();
      }
    } catch {
      setStatusMessage("Erreur réseau, réessaie.");
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }

  const iconEl = (
    <span className="relative inline-flex items-center justify-center">
      {justSaved && (
        <span
          aria-hidden="true"
          className="animate-bookmark-ring pointer-events-none absolute -inset-1.5 rounded-full border border-hot"
        />
      )}
      <Bookmark
        className={cn(
          "h-3.5 w-3.5 transition-transform duration-150",
          justSaved && "animate-bookmark-pop"
        )}
        strokeWidth={1.75}
        fill={favorited ? "currentColor" : "none"}
        aria-hidden="true"
      />
    </span>
  );

  if (variant === "pill") {
    return (
      <div className={cn("inline-flex flex-col items-end", className)}>
        <button
          type="button"
          disabled={pending}
          onClick={toggleFavorite}
          aria-pressed={favorited}
          aria-busy={pending}
          className={cn(
            "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-[background-color,color,border-color,transform] duration-200 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer sm:h-9 sm:px-3.5",
            favorited
              ? "border-foreground bg-foreground text-surface"
              : "border-input-border bg-surface text-foreground hover:border-foreground/40"
          )}
        >
          {iconEl}
          <span>{favorited ? "Sauvegardé" : "Sauvegarder"}</span>
        </button>
        <span aria-live="polite" className="sr-only">
          {statusMessage}
        </span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={toggleFavorite}
        aria-pressed={favorited}
        aria-busy={pending}
        aria-label={favorited ? "Retirer des favoris" : "Ajouter aux favoris"}
        title={favorited ? "Retirer des favoris" : "Sauvegarder"}
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-foreground/15 bg-surface/85 text-foreground shadow-[0_1px_4px_rgba(30,26,22,0.06)] backdrop-blur-md transition-[background-color,border-color,transform] duration-150 ease-out after:absolute after:-inset-1.5 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer motion-reduce:transform-none sm:h-8 sm:w-8 sm:after:inset-0",
          favorited && "border-foreground/40 bg-surface text-foreground",
          className
        )}
      >
        {iconEl}
      </button>
      <span aria-live="polite" className="sr-only">
        {statusMessage}
      </span>
    </>
  );
}
