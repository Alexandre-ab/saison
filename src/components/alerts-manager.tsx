"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BellPlus, Pause, Play, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeAlert, MAX_ALERTS_PER_USER, type AlertItem } from "@/lib/alerts";
import { CATEGORIES, parseCategoryFilter, SIZES_BY_CATEGORY } from "@/lib/deals";
import type { FeedFilters } from "@/lib/feed-filters";
import { USER_SIZE_GROUPS } from "@/lib/user-sizes";
import { cn, readApiError } from "@/lib/utils";

type FeedbackArea = "form" | "list";
type Feedback = { text: string; isError: boolean; area: FeedbackArea };
type Prefill = Pick<FeedFilters, "q" | "category" | "brand" | "size" | "maxPrice">;

const EMPTY_FORM = { keywords: "", category: "", brand: "", size: "", maxPrice: "" };

const labelClass = "text-xs font-medium text-muted";
const selectClass =
  "h-11 w-full cursor-pointer rounded-xl border border-input-border bg-background px-3 text-base text-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-10 sm:text-sm";

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Paris", // identique serveur/navigateur : pas d'écart d'hydratation
});

/** Tailles proposées, limitées à la catégorie choisie. */
function getSizeGroups(category: string) {
  const value = parseCategoryFilter(category);
  return value ? [{ label: "Tailles", sizes: SIZES_BY_CATEGORY[value] }] : USER_SIZE_GROUPS;
}

/** Écarte une taille absente de la catégorie : elle ne correspondrait à aucune offre. */
function withValidSize(form: typeof EMPTY_FORM) {
  const isValid = getSizeGroups(form.category).some(({ sizes }) => sizes.includes(form.size));
  return isValid ? form : { ...form, size: "" };
}

/** Résultat affiché près de l'action : toujours présent pour être annoncé par les lecteurs d'écran. */
function FeedbackMessage({ feedback, area }: { feedback: Feedback | null; area: FeedbackArea }) {
  const current = feedback?.area === area ? feedback : null;
  return (
    <p
      aria-live="polite"
      className={cn("text-xs font-medium", current?.isError ? "text-hot" : "text-muted")}
    >
      {current?.text}
    </p>
  );
}

export function AlertsManager({ alerts, prefill }: { alerts: AlertItem[]; prefill: Prefill }) {
  const router = useRouter();
  const [form, setForm] = useState(() =>
    withValidSize({
      keywords: prefill.q ?? "",
      category: prefill.category ?? "",
      brand: prefill.brand ?? "",
      size: prefill.size ?? "",
      maxPrice: prefill.maxPrice ? String(prefill.maxPrice) : "",
    })
  );
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  const pending = sending || refreshing;

  const update = (key: keyof typeof EMPTY_FORM) => (value: string) =>
    setForm((prev) => withValidSize({ ...prev, [key]: value }));

  /** Envoie la requête, affiche le résultat puis recharge la liste. Vrai si elle a réussi. */
  async function send(path: string, method: "POST" | "PATCH" | "DELETE", success: string, body?: unknown) {
    if (pending) return false;
    const area: FeedbackArea = method === "POST" ? "form" : "list";
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/profile/alerts${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      setFeedback(
        res.ok
          ? { text: success, isError: false, area }
          : { text: await readApiError(res, "Action impossible."), isError: true, area }
      );
      if (res.ok || res.status === 404) startRefresh(() => router.refresh());
      return res.ok;
    } catch {
      setFeedback({ text: "Erreur réseau. Réessaie.", isError: true, area });
      return false;
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await send("", "POST", "Alerte créée.", form)) setForm(EMPTY_FORM);
  }

  async function handleDelete(id: string) {
    if (await send(`/${id}`, "DELETE", "Alerte supprimée.")) {
      // Le bouton disparaît avec l'alerte : le focus revient au titre de la liste
      listHeadingRef.current?.focus();
    }
    setConfirmingId(null);
  }

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="new-alert-heading"
        className="space-y-5 rounded-3xl border border-border bg-surface p-6 sm:p-8"
      >
        <div className="space-y-1">
          <h2 id="new-alert-heading" className="text-lg font-bold tracking-tight">
            Nouvelle alerte
          </h2>
          <p className="text-sm text-muted">
            Remplis au moins un critère. Une offre doit tous les respecter pour te prévenir.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="alert-keywords" className={labelClass}>
              Modèle ou mots-clés
            </label>
            <Input
              id="alert-keywords"
              value={form.keywords}
              onChange={(e) => update("keywords")(e.target.value)}
              placeholder="New Balance 990v6"
              maxLength={80}
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="alert-category" className={labelClass}>
              Catégorie
            </label>
            <select
              id="alert-category"
              value={form.category}
              onChange={(e) => update("category")(e.target.value)}
              className={selectClass}
            >
              <option value="">Toutes les catégories</option>
              {CATEGORIES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="alert-brand" className={labelClass}>
              Marque
            </label>
            <Input
              id="alert-brand"
              value={form.brand}
              onChange={(e) => update("brand")(e.target.value)}
              placeholder="Toutes les marques"
              maxLength={60}
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="alert-size" className={labelClass}>
              Taille
            </label>
            <select
              id="alert-size"
              value={form.size}
              onChange={(e) => update("size")(e.target.value)}
              className={selectClass}
            >
              <option value="">Toutes les tailles</option>
              {getSizeGroups(form.category).map(({ label, sizes }) => (
                <optgroup key={label} label={label}>
                  {sizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="alert-max-price" className={labelClass}>
              Prix maximum (€)
            </label>
            <Input
              id="alert-max-price"
              inputMode="decimal"
              value={form.maxPrice}
              onChange={(e) => update("maxPrice")(e.target.value)}
              placeholder="150"
              autoComplete="off"
            />
          </div>

          <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
            <Button
              type="submit"
              aria-disabled={pending}
              aria-busy={pending}
              className="aria-disabled:opacity-50"
            >
              <BellPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Créer l&apos;alerte
            </Button>
            <FeedbackMessage feedback={feedback} area="form" />
          </div>
        </form>
      </section>

      <section aria-labelledby="alerts-heading" className="space-y-4">
        <h2
          id="alerts-heading"
          ref={listHeadingRef}
          tabIndex={-1}
          className="text-lg font-bold tracking-tight focus:outline-none"
        >
          Alertes enregistrées{" "}
          <span className="text-sm font-medium text-muted">
            ({alerts.length} sur {MAX_ALERTS_PER_USER})
          </span>
        </h2>
        <FeedbackMessage feedback={feedback} area="list" />

        {alerts.length === 0 ? (
          <p className="rounded-3xl border border-border bg-surface p-10 text-center text-sm text-muted">
            Aucune alerte pour l&apos;instant.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-3xl border border-border bg-surface px-6 sm:px-8">
            {alerts.map((alert) => {
              const summary = describeAlert(alert).join(" · ");
              const ToggleIcon = alert.active ? Pause : Play;
              return (
                <li key={alert.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm font-medium wrap-anywhere">{summary}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <Badge variant={alert.active ? "default" : "subtle"}>
                        {alert.active ? "Actif" : "En pause"}
                      </Badge>
                      <span className="text-xs text-muted">
                        {alert.lastNotifiedAt
                          ? `Dernier envoi : ${dateFormat.format(alert.lastNotifiedAt)}`
                          : "Aucun envoi pour l'instant"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {confirmingId === alert.id ? (
                      <>
                        <button
                          type="button"
                          autoFocus
                          aria-disabled={pending}
                          aria-label={`Confirmer la suppression de l'alerte ${summary}`}
                          onClick={() => handleDelete(alert.id)}
                          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-hot px-4 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-disabled:opacity-50 sm:h-9"
                        >
                          Confirmer
                        </button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmingId(null)}
                          className="h-11 sm:h-9"
                        >
                          Annuler
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-disabled={pending}
                          aria-label={`${alert.active ? "Mettre en pause" : "Activer"} l'alerte ${summary}`}
                          onClick={() =>
                            send(
                              `/${alert.id}`,
                              "PATCH",
                              alert.active ? "Alerte mise en pause." : "Alerte activée.",
                              { active: !alert.active }
                            )
                          }
                          className="h-11 aria-disabled:opacity-50 sm:h-9"
                        >
                          <ToggleIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {alert.active ? "Mettre en pause" : "Activer"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Supprimer l'alerte ${summary}`}
                          onClick={() => setConfirmingId(alert.id)}
                          className="h-11 text-muted hover:border-hot hover:text-hot sm:h-9"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Supprimer
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
