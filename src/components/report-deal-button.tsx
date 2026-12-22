"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Clock, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REPORT_REASONS, type ReportReason } from "@/lib/report-schemas";
import { cn } from "@/lib/utils";

const PANEL_ID = "report-deal-panel";

const QUICK_REASONS = [
  { value: "expired", label: "Expiré ?", Icon: Clock },
  { value: "wrong_price", label: "Prix changé ?", Icon: Tag },
] as const satisfies readonly { value: ReportReason; label: string; Icon: typeof Clock }[];

const OTHER_REASONS = REPORT_REASONS.filter(
  ({ value }) => !QUICK_REASONS.some((quick) => quick.value === value)
);

const buttonClass = "min-h-11 px-3.5 text-xs aria-disabled:opacity-50";

export function ReportDealButton({
  dealId,
  isAuthenticated,
  isExpired,
}: {
  dealId: string;
  isAuthenticated: boolean;
  isExpired: boolean;
}) {
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  // Un seul signalement par membre et par offre
  const [reported, setReported] = useState(false);
  const [message, setMessage] = useState("");

  // aria-disabled plutôt que disabled : le focus clavier reste sur le bouton
  const locked = pending || reported;

  function redirectToLogin() {
    router.push(`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTrigger() {
    if (!isAuthenticated) return redirectToLogin();
    if (locked) return;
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
    if (!isAuthenticated) return redirectToLogin();
    if (locked) return;
    setPending(true);
    setMessage("");
    try {
      const res = await fetch(`/api/deals/${dealId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        hidden?: boolean;
        expired?: boolean;
      };
      setMessage(
        !res.ok
          ? data.error ?? "Impossible d'envoyer ton signalement."
          : data.expired
            ? "Merci, l'offre est maintenant marquée comme expirée."
            : "Merci, ton signalement a été transmis aux modérateurs."
      );
      if (res.ok || res.status === 409) {
        setReported(true);
        if (open) close();
      }
      // Offre masquée : on laisse la fiche affichée, un rechargement la rendrait introuvable
      if (data.expired && !data.hidden) router.refresh();
    } catch {
      setMessage("Erreur réseau. Réessaie.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div onKeyDown={handleKeyDown} className="space-y-2">
      <div role="group" aria-label="Signaler cette offre" className="flex flex-wrap gap-2">
        {QUICK_REASONS.filter(({ value }) => value !== "expired" || !isExpired || reported).map(
          ({ value, label, Icon }) => (
            <Button
              key={value}
              type="button"
              variant="outline"
              aria-disabled={locked}
              onClick={() => submit(value)}
              className={buttonClass}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Button>
          )
        )}
        <Button
          ref={triggerRef}
          type="button"
          variant="ghost"
          aria-disabled={locked}
          aria-expanded={open}
          aria-controls={open ? PANEL_ID : undefined}
          onClick={handleTrigger}
          className={buttonClass}
        >
          Autre motif
          <ChevronDown
            className={cn("h-3.5 w-3.5 transition-transform duration-150", open && "rotate-180")}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Button>
      </div>

      {open && (
        <fieldset
          id={PANEL_ID}
          className="animate-panel-in rounded-2xl border border-border bg-background p-4"
        >
          <legend className="sr-only">Autre motif de signalement</legend>
          <div className="grid grid-cols-2 gap-2">
            {OTHER_REASONS.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                aria-disabled={pending}
                onClick={() => submit(value)}
                className={buttonClass}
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
