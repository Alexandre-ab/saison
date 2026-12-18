"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FeedNetwork } from "@/lib/feed-source-schemas";
import { cn, readApiError } from "@/lib/utils";

export interface AdminFeedSourceRow {
  id: string;
  name: string;
  url: string;
  network: string;
  minDiscount: number;
  active: boolean;
  lastSyncedAt: Date | null;
  lastSummary: string | null;
}

const NETWORK_LABELS: Record<FeedNetwork, string> = {
  awin: "Awin",
  impact: "Impact",
  effiliation: "Effiliation",
  custom: "Autre flux officiel",
};

const EMPTY_FORM = { name: "", url: "", network: "awin" as FeedNetwork, minDiscount: "25" };

const selectClass =
  "flex h-11 w-full cursor-pointer rounded-xl border border-input-border bg-background px-3.5 text-base text-foreground transition-[border-color,box-shadow] duration-150 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-10 sm:text-sm";

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Paris", // identique serveur/navigateur : pas d'écart d'hydratation
});

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function FeedItem({ source, onError }: { source: AdminFeedSourceRow; onError: (msg: string) => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function send(method: "PATCH" | "DELETE") {
    setPending(true);
    try {
      const res = await fetch(`/api/admin/feeds/${source.id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "PATCH" ? JSON.stringify({ active: !source.active }) : undefined,
      });
      if (!res.ok) onError(await readApiError(res, "Action impossible."));
      router.refresh();
    } catch {
      onError("Erreur réseau. Réessaie.");
    } finally {
      setPending(false);
      setConfirming(false);
    }
  }

  const label = NETWORK_LABELS[source.network as FeedNetwork] ?? source.network;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{source.name}</p>
        <p className="truncate text-xs text-muted">
          {label} · {hostOf(source.url)} · remise ≥ {source.minDiscount} %
        </p>
        <p className="truncate text-xs text-muted">
          {source.lastSyncedAt
            ? `Synchro ${dateFormat.format(new Date(source.lastSyncedAt))} · ${source.lastSummary ?? "—"}`
            : "Jamais synchronisée"}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          role="switch"
          aria-checked={source.active}
          aria-label={`Source ${source.name} ${source.active ? "active" : "inactive"}`}
          disabled={pending}
          onClick={() => send("PATCH")}
          className={cn(
            "inline-flex h-11 min-w-[84px] items-center justify-center rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer sm:h-9",
            source.active
              ? "border-foreground bg-foreground text-surface"
              : "border-input-border bg-surface text-muted hover:text-foreground"
          )}
        >
          {source.active ? "Active" : "Inactive"}
        </button>

        {confirming ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => send("DELETE")}
              className="inline-flex h-11 items-center justify-center rounded-full bg-hot px-3.5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer sm:h-9"
            >
              {pending ? "Suppression…" : "Confirmer"}
            </button>
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setConfirming(false)}>
              Annuler
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setConfirming(true)}
            aria-label={`Supprimer la source ${source.name}`}
            title="Supprimer"
            className="text-muted hover:border-hot hover:text-hot"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        )}
      </div>
    </li>
  );
}

export function AdminFeedsPanel({ sources }: { sources: AdminFeedSourceRow[] }) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof EMPTY_FORM) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, minDiscount: Number(form.minDiscount), active: true }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Ajout impossible."));
        return;
      }
      setForm(EMPTY_FORM);
      router.refresh();
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="feed-name" className="text-xs font-medium">
            Nom
          </label>
          <Input
            id="feed-name"
            value={form.name}
            onChange={(e) => update("name")(e.target.value)}
            placeholder="Awin — Zalando FR"
            required
            autoComplete="off"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="feed-network" className="text-xs font-medium">
            Réseau
          </label>
          <select
            id="feed-network"
            value={form.network}
            onChange={(e) => update("network")(e.target.value)}
            className={selectClass}
          >
            {(Object.keys(NETWORK_LABELS) as FeedNetwork[]).map((network) => (
              <option key={network} value={network}>
                {NETWORK_LABELS[network]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="feed-url" className="text-xs font-medium">
            URL officielle du flux
          </label>
          <Input
            id="feed-url"
            type="url"
            inputMode="url"
            value={form.url}
            onChange={(e) => update("url")(e.target.value)}
            placeholder="https://productdata.awin.com/datafeed/download/…"
            required
            autoComplete="off"
          />
          <p className="text-[11px] text-muted">
            Export CSV, CSV.gz ou JSON fourni par le réseau ou le marchand. https:// uniquement, jamais de page web
            scrapée.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="feed-minDiscount" className="text-xs font-medium">
            Remise minimale (%)
          </label>
          <Input
            id="feed-minDiscount"
            type="number"
            inputMode="numeric"
            min={10}
            max={90}
            step={1}
            value={form.minDiscount}
            onChange={(e) => update("minDiscount")(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" disabled={submitting} className="sm:w-auto">
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            {submitting ? "Ajout…" : "Ajouter la source"}
          </Button>
          {error && (
            <p role="alert" className="text-xs font-medium text-hot">
              {error}
            </p>
          )}
        </div>
      </form>

      {sources.length === 0 ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center text-sm text-muted">
          Aucune source de flux enregistrée.
        </p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {sources.map((source) => (
            <FeedItem key={source.id} source={source} onError={setError} />
          ))}
        </ul>
      )}
    </div>
  );
}
