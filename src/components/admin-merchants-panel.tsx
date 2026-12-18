"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Network = "awin" | "skimlinks" | "utm" | "custom";

export interface AdminMerchantRow {
  id: string;
  name: string;
  domain: string;
  network: string;
  merchantId: string | null;
  publisherId: string | null;
  templateUrl: string | null;
  active: boolean;
}

const NETWORK_LABELS: Record<Network, string> = {
  awin: "Awin",
  skimlinks: "Skimlinks",
  utm: "UTM (lien direct)",
  custom: "Personnalisé",
};

const EMPTY_FORM = { name: "", domain: "", network: "awin" as Network, merchantId: "", publisherId: "", templateUrl: "" };

async function readError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return data.error ?? fallback;
}

function MerchantItem({ merchant, onError }: { merchant: AdminMerchantRow; onError: (msg: string) => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function send(method: "PATCH" | "DELETE") {
    setPending(true);
    try {
      const res = await fetch(`/api/admin/merchants/${merchant.id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "PATCH" ? JSON.stringify({ active: !merchant.active }) : undefined,
      });
      if (!res.ok) onError(await readError(res, "Action impossible."));
      router.refresh();
    } catch {
      onError("Erreur réseau. Réessaie.");
    } finally {
      setPending(false);
      setConfirming(false);
    }
  }

  const label = NETWORK_LABELS[merchant.network as Network] ?? merchant.network;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{merchant.name}</p>
        <p className="truncate text-xs text-muted">
          {merchant.domain} · {label}
          {merchant.merchantId && ` · #${merchant.merchantId}`}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          role="switch"
          aria-checked={merchant.active}
          aria-label={`Programme ${merchant.name} ${merchant.active ? "actif" : "inactif"}`}
          disabled={pending}
          onClick={() => send("PATCH")}
          className={cn(
            "inline-flex h-11 min-w-[84px] items-center justify-center rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 cursor-pointer sm:h-9",
            merchant.active
              ? "border-foreground bg-foreground text-surface"
              : "border-input-border bg-surface text-muted hover:text-foreground"
          )}
        >
          {merchant.active ? "Actif" : "Inactif"}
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
            aria-label={`Supprimer le programme ${merchant.name}`}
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

export function AdminMerchantsPanel({ merchants }: { merchants: AdminMerchantRow[] }) {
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
      const res = await fetch("/api/admin/merchants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          templateUrl: form.network === "custom" ? form.templateUrl : "",
          active: true,
        }),
      });
      if (!res.ok) {
        setError(await readError(res, "Ajout impossible."));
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

  const fields: { key: keyof typeof EMPTY_FORM; label: string; placeholder: string; required?: boolean }[] = [
    { key: "name", label: "Nom", placeholder: "Zalando", required: true },
    { key: "domain", label: "Domaine", placeholder: "zalando.fr", required: true },
    { key: "merchantId", label: "ID marchand", placeholder: "Optionnel" },
    { key: "publisherId", label: "ID éditeur", placeholder: "Optionnel (sinon valeur par défaut)" },
  ];

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <label htmlFor={`merchant-${field.key}`} className="text-xs font-medium">
              {field.label}
            </label>
            <Input
              id={`merchant-${field.key}`}
              value={form[field.key]}
              onChange={(e) => update(field.key)(e.target.value)}
              placeholder={field.placeholder}
              required={field.required}
              autoComplete="off"
            />
          </div>
        ))}

        <div className="space-y-1.5">
          <label htmlFor="merchant-network" className="text-xs font-medium">
            Réseau
          </label>
          <select
            id="merchant-network"
            value={form.network}
            onChange={(e) => update("network")(e.target.value)}
            className="flex h-11 w-full cursor-pointer rounded-xl border border-input-border bg-background px-3.5 text-base text-foreground transition-[border-color,box-shadow] duration-150 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-10 sm:text-sm"
          >
            {(Object.keys(NETWORK_LABELS) as Network[]).map((network) => (
              <option key={network} value={network}>
                {NETWORK_LABELS[network]}
              </option>
            ))}
          </select>
        </div>

        {form.network === "custom" && (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="merchant-templateUrl" className="text-xs font-medium">
              Modèle d&apos;URL
            </label>
            <Input
              id="merchant-templateUrl"
              type="url"
              inputMode="url"
              value={form.templateUrl}
              onChange={(e) => update("templateUrl")(e.target.value)}
              placeholder="https://suivi.exemple.com/?url={encodedUrl}&ref={dealId}"
              required
              autoComplete="off"
            />
            <p className="text-[11px] text-muted">
              Variables : {"{encodedUrl}"}, {"{dealId}"}, {"{merchantId}"}, {"{publisherId}"}.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" disabled={submitting} className="sm:w-auto">
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            {submitting ? "Ajout…" : "Ajouter le programme"}
          </Button>
          {error && (
            <p role="alert" className="text-xs font-medium text-hot">
              {error}
            </p>
          )}
        </div>
      </form>

      {merchants.length === 0 ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center text-sm text-muted">
          Aucun programme marchand configuré.
        </p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {merchants.map((merchant) => (
            <MerchantItem key={merchant.id} merchant={merchant} onError={setError} />
          ))}
        </ul>
      )}
    </div>
  );
}
