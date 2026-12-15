"use client";

import { useState } from "react";
import { Check, Copy, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyPromoCode({ code }: { code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-input-border bg-surface-muted/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Tag
            className="h-4 w-4 shrink-0 text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Code promo
            </p>
            <p className="truncate font-mono text-sm font-bold tracking-wider text-foreground">
              {code}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={status === "copied" ? "primary" : "outline"}
          size="sm"
          onClick={handleCopy}
          className="min-w-[92px] shrink-0"
        >
          {status === "copied" ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Copié
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Copier
            </>
          )}
        </Button>
      </div>

      <p aria-live="polite" className="text-xs text-hot">
        {status === "error"
          ? "Copie impossible automatiquement — sélectionne le code manuellement."
          : ""}
        <span className="sr-only">
          {status === "copied" ? `Code ${code} copié dans le presse-papiers.` : ""}
        </span>
      </p>
    </div>
  );
}
