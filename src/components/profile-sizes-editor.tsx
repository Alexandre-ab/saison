"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { USER_SIZE_GROUPS } from "@/lib/user-sizes";
import { cn } from "@/lib/utils";

type Feedback = { text: string; isError: boolean };

export function ProfileSizesEditor({ initialSizes }: { initialSizes: string[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(initialSizes));
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  function toggle(size: string) {
    if (pending) return;
    setFeedback(null);
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(size)) next.add(size);
      return next;
    });
  }

  async function save() {
    if (pending) return;
    setPending(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/profile/sizes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sizes: Array.from(selected) }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ text: data.error ?? "Impossible d'enregistrer tes tailles.", isError: true });
        return;
      }
      setFeedback({
        text: selected.size > 0
          ? "Tailles enregistrées. L'accueil affiche les offres à ta taille."
          : "Tailles effacées. L'accueil affiche toutes les offres.",
        isError: false,
      });
      // L'accueil déjà visité est en cache côté client : il doit reprendre les nouvelles tailles
      router.refresh();
    } catch {
      setFeedback({ text: "Erreur réseau. Réessaie.", isError: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      id="tailles"
      aria-labelledby="sizes-heading"
      className="scroll-mt-24 space-y-5 rounded-3xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="space-y-1">
        <h2 id="sizes-heading" className="text-lg font-bold tracking-tight">
          Mes tailles
        </h2>
        <p className="text-sm text-muted">
          L&apos;accueil n&apos;affiche que les offres disponibles dans ces tailles. Tu peux désactiver ce filtre à tout moment.
        </p>
      </div>

      {USER_SIZE_GROUPS.map(({ label, sizes }) => (
        <fieldset key={label}>
          <legend className="mb-2.5 text-xs font-medium text-muted">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => {
              const active = selected.has(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => toggle(size)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:min-h-9",
                    active
                      ? "border-foreground bg-foreground text-surface"
                      : "border-input-border bg-surface text-muted hover:border-foreground/40 hover:text-foreground"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={save}
          aria-disabled={pending}
          aria-busy={pending}
          className="min-w-32 aria-disabled:opacity-50"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <p
          aria-live="polite"
          className={cn("text-xs font-medium", feedback?.isError ? "text-hot" : "text-muted")}
        >
          {feedback?.text}
        </p>
      </div>
    </section>
  );
}
