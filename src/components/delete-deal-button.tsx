"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteDealButton({
  dealId,
  redirectTo,
}: {
  dealId: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleDelete() {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, { method: "DELETE" });
      if (!res.ok) return;

      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={handleDelete}
          className="bg-hot text-surface hover:bg-hot/90"
        >
          {pending ? "Suppression..." : "Confirmer"}
        </Button>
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
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setConfirming(true)}
      className="text-muted hover:border-hot/40 hover:text-hot"
    >
      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
      Supprimer
    </Button>
  );
}
