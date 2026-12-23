"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseFeedRecords } from "@/lib/feed-csv";
import { MIN_FEED_DISCOUNT_PERCENT, prepareFeedItems } from "@/lib/ingest";
import { cn, readApiError } from "@/lib/utils";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
// Un lot = une requête D1 par offre et une image à copier : 10 respecte les deux plafonds du plan gratuit
const BATCH_SIZE = 10;

type Prepared = { fileName: string; items: Record<string, unknown>[]; skipped: number };
type Totals = { created: number; skippedDuplicate: number; skippedLowDiscount: number };

const numberFormat = new Intl.NumberFormat("fr-FR");

export function AdminFeedImport() {
  const router = useRouter();
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Totals | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadFile(file: File | undefined) {
    setResult(null);
    setError(null);
    setPrepared(null);
    if (!file) return;

    const isJson = /\.json$/i.test(file.name) || file.type.includes("json");
    if (!isJson && !/\.csv$/i.test(file.name) && !file.type.includes("csv")) {
      setError("Format non pris en charge : choisis un fichier .csv ou .json.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("Fichier trop volumineux (5 Mo maximum). Utilise le script CLI pour les gros flux.");
      return;
    }

    try {
      // Analyse entièrement dans le navigateur : le serveur ne reçoit que des lots validés
      const { items, skippedInvalid } = prepareFeedItems(parseFeedRecords(await file.text(), isJson));
      setPrepared({ fileName: file.name, items, skipped: skippedInvalid });
    } catch (err) {
      setError(err instanceof SyntaxError ? "JSON illisible." : err instanceof Error ? err.message : "Fichier illisible.");
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (progress === null) void loadFile(event.dataTransfer.files[0]);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    void loadFile(event.target.files?.[0]);
    event.target.value = "";
  }

  async function importItems() {
    if (!prepared?.items.length || progress !== null) return;
    const totals: Totals = { created: 0, skippedDuplicate: 0, skippedLowDiscount: 0 };
    setError(null);
    setProgress(0);

    try {
      for (let i = 0; i < prepared.items.length; i += BATCH_SIZE) {
        const res = await fetch("/api/admin/ingest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: prepared.items.slice(i, i + BATCH_SIZE),
            minDiscount: MIN_FEED_DISCOUNT_PERCENT,
          }),
        });
        if (!res.ok) {
          setError(`Lot ${i / BATCH_SIZE + 1} refusé : ${await readApiError(res, "erreur inconnue")}`);
          break;
        }
        const body = (await res.json()) as Partial<Totals>;
        totals.created += body.created ?? 0;
        totals.skippedDuplicate += body.skippedDuplicate ?? 0;
        totals.skippedLowDiscount += body.skippedLowDiscount ?? 0;
        setProgress(Math.min(i + BATCH_SIZE, prepared.items.length));
      }
    } catch {
      setError("Erreur réseau pendant l'import. Les lots déjà envoyés sont conservés.");
    } finally {
      setResult(totals);
      setPrepared(null);
      setProgress(null);
      router.refresh();
    }
  }

  const busy = progress !== null;

  return (
    <div className="space-y-4">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-input-border bg-surface-muted/50 px-4 py-6 text-center transition-colors duration-150 focus-within:ring-2 focus-within:ring-foreground/60 focus-within:ring-offset-2 focus-within:ring-offset-background hover:border-foreground",
          dragging && "border-foreground bg-surface-muted",
          busy && "pointer-events-none opacity-60"
        )}
      >
        <FileUp className="h-6 w-6 text-muted" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-base font-medium sm:text-sm">Dépose un export .csv ou .json</span>
        <span className="text-xs text-muted">ou touche pour choisir un fichier · 5 Mo maximum</span>
        <input
          type="file"
          accept=".csv,.json,text/csv,application/json"
          onChange={handleChange}
          disabled={busy}
          className="sr-only"
        />
      </label>

      <div aria-live="polite" className="space-y-3">
        {prepared && (
          <div className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{prepared.fileName}</p>
              <p className="text-xs text-muted">
                <strong className="tabular-nums text-foreground">{numberFormat.format(prepared.items.length)}</strong>{" "}
                prêtes · <span className="tabular-nums">{numberFormat.format(prepared.skipped)}</span> ignorées
              </p>
            </div>
            <Button type="button" onClick={importItems} disabled={busy || prepared.items.length === 0}>
              <Upload className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {busy
                ? `Import… ${numberFormat.format(progress)} / ${numberFormat.format(prepared.items.length)}`
                : "Importer dans la file"}
            </Button>
          </div>
        )}

        {result && (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm">
            <strong className="tabular-nums">{numberFormat.format(result.created)}</strong> ajoutées en attente ·{" "}
            <span className="tabular-nums">{numberFormat.format(result.skippedDuplicate)}</span> doublons ·{" "}
            <span className="tabular-nums">{numberFormat.format(result.skippedLowDiscount)}</span> &lt;{" "}
            {MIN_FEED_DISCOUNT_PERCENT} %
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs font-medium text-hot">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
