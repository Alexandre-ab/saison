"use client";

import { useRef, useState } from "react";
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
  const [favorited, setFavorited] = useState(initialFavorited);
  const [pending, setPending] = useState(false);

  async function toggleFavorite() {
    if (inFlightRef.current) return;

    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`);
      return;
    }

    inFlightRef.current = true;
    setPending(true);

    try {
      const res = await fetch(`/api/deals/${dealId}/favorite`, {
        method: "POST",
      });
      if (!res.ok) return;

      const data = (await res.json()) as { favorited?: boolean };
      if (typeof data.favorited === "boolean") {
        setFavorited(data.favorited);
        router.refresh();
      }
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={toggleFavorite}
        aria-pressed={favorited}
        aria-busy={pending}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer",
          favorited
            ? "border-foreground bg-foreground text-surface"
            : "border-border bg-surface text-foreground hover:border-foreground/30",
          className
        )}
      >
        <Bookmark
          className="h-3.5 w-3.5"
          strokeWidth={1.75}
          fill={favorited ? "currentColor" : "none"}
        />
        <span>{favorited ? "Sauvegardé" : "Sauvegarder"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={toggleFavorite}
      aria-pressed={favorited}
      aria-busy={pending}
      aria-label={favorited ? "Retirer des favoris" : "Ajouter aux favoris"}
      title={favorited ? "Retirer des favoris" : "Sauvegarder"}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full border border-foreground/10 bg-surface/82 text-foreground shadow-[0_1px_4px_rgba(30,26,22,0.06)] backdrop-blur-md transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer",
        favorited && "border-foreground/30 bg-surface text-foreground",
        className
      )}
    >
      <Bookmark
        className="h-3.5 w-3.5"
        strokeWidth={1.75}
        fill={favorited ? "currentColor" : "none"}
      />
    </button>
  );
}
