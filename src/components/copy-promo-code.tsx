"use client";

import { useState } from "react";
import { Check, Copy, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyPromoCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencieux si le presse-papiers est bloqué
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-foreground/25 bg-surface-muted/70 px-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Tag className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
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
        variant={copied ? "primary" : "outline"}
        size="sm"
        onClick={handleCopy}
        className="shrink-0"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
            Copié
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            Copier
          </>
        )}
      </Button>
    </div>
  );
}
