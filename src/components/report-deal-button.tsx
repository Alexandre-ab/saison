"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REPORT_REASONS, type ReportReason } from "@/lib/report-schemas";

const PANEL_ID = "report-deal-panel";

export function ReportDealButton({
  dealId,
  isAuthenticated,
}: {
  dealId: string;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTrigger() {
    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`);
      return;
    }
    setMessage("");
    setOpen((prev) => !prev);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  async function submit(reason: ReportReason) {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const res = await fetch(`/api/deals/${dealId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setMessage(
        res.ok
          ? "Merci, ton signalement a été transmis aux modérateurs."
          : data.error ?? "Impossible d'envoyer ton signalement."
      );
      if (res.ok || res.status === 409) close();
    } catch {
      setMessage("Erreur réseau. Réessaie.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div onKeyDown={handleKeyDown} className="space-y-2">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="md"
        aria-expanded={open}
        aria-controls={open ? PANEL_ID : undefined}
        onClick={handleTrigger}
        className="-ml-3 px-3 text-xs"
      >
        <Flag className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        Signaler cette offre
      </Button>

      {open && (
        <fieldset
          id={PANEL_ID}
          disabled={pending}
          className="animate-panel-in rounded-2xl border border-border bg-background p-4"
        >
          <legend className="sr-only">Motif du signalement</legend>
          <p aria-hidden="true" className="mb-3 text-xs font-medium text-foreground">
            Quel est le problème ?
          </p>
          <div className="grid grid-cols-2 gap-2">
            {REPORT_REASONS.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                onClick={() => submit(value)}
                className="px-3 text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}

      <p aria-live="polite" className="text-xs text-muted">
        {message}
      </p>
    </div>
  );
}
