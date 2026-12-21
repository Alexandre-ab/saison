"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Tag } from "lucide-react";
import { cn } from "@/lib/utils";

export function InlinePromoCopy({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  async function handleCopy() {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    timerRef.current = setTimeout(() => setStatus("idle"), 1800);
  }

  const copied = status === "copied";

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copier le code promo ${code}`}
        title="Copier le code"
        className={cn(
          "relative inline-flex h-7 max-w-full items-center gap-1 rounded-full border border-dashed px-2.5 text-[11px] font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out after:absolute after:inset-x-0 after:-inset-y-2 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer motion-reduce:transform-none sm:after:inset-y-0",
          copied
            ? "border-foreground bg-foreground text-surface"
            : "border-input-border bg-surface-muted text-foreground hover:border-foreground/40",
          className
        )}
      >
        {copied ? (
          <Check className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
        ) : (
          <Tag className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span className="truncate font-mono tracking-wide">
          {copied ? "Copié" : code}
        </span>
      </button>
      <span aria-live="polite" className="sr-only">
        {copied
          ? `Code ${code} copié dans le presse-papiers.`
          : status === "error"
            ? "Copie impossible, sélectionne le code manuellement."
            : ""}
      </span>
    </>
  );
}
