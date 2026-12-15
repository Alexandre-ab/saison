"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteDealButton({
  dealId,
  redirectTo,
  compact = false,
}: {
  dealId: string;
  redirectTo?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (confirming) {
      confirmRef.current?.focus();
    }
  }, [confirming]);

  async function handleDelete() {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const res = await fetch(`/api/deals/${dealId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Suppression impossible.");
        setConfirming(false);
        return;
      }

      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch {
      setError("Erreur réseau. Réessaie.");
      setConfirming(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {confirming ? (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            ref={confirmRef}
            type="button"
            disabled={pending}
            onClick={handleDelete}
            className="inline-flex h-10 items-center justify-center rounded-full bg-hot px-3.5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer sm:h-8"
          >
            {pending ? "Suppression…" : "Confirmer"}
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => setConfirming(false)}
          >
            Annuler
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size={compact ? "icon" : "sm"}
          onClick={() => setConfirming(true)}
          aria-label="Supprimer ce bon plan"
          title="Supprimer"
          className="text-muted hover:border-hot hover:text-hot"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {!compact && <span>Supprimer</span>}
        </Button>
      )}

      {error && (
        <p role="alert" className="text-[11px] font-medium text-hot">
          {error}
        </p>
      )}
    </div>
  );
}
