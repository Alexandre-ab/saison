"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

interface TurnstileOptions {
  sitekey: string;
  theme: "light" | "dark";
  size: "flexible" | "compact";
  language: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileOptions) => string | undefined;
      remove: (widgetId: string) => void;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
/** Largeur minimale du format « flexible » de Turnstile. */
const FLEXIBLE_MIN_WIDTH = 300;

export const isTurnstileEnabled = Boolean(SITE_KEY);

/**
 * Vérification anti-robot Cloudflare ; n'affiche et ne charge rien sans clé de site.
 * Un jeton ne sert qu'une fois : changer la `key` du composant en redemande un.
 */
export function TurnstileWidget({ onToken }: { onToken: (token: string | null) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!ready || !SITE_KEY || !container || !window.turnstile) return;

    const widgetId = window.turnstile.render(container, {
      sitekey: SITE_KEY,
      theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
      size: container.clientWidth < FLEXIBLE_MIN_WIDTH ? "compact" : "flexible",
      language: "fr",
      callback: (token) => {
        setFailed(false);
        onToken(token);
      },
      "expired-callback": () => onToken(null),
      "error-callback": () => {
        setFailed(true);
        onToken(null);
      },
    });

    return () => {
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [ready, onToken]);

  if (!SITE_KEY) return null;

  return (
    <div className="space-y-1.5">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={containerRef} className="min-h-[65px]" />
      <p aria-live="polite" className="text-xs text-hot">
        {failed && "La vérification anti-robot n'a pas pu se charger. Recharge la page."}
      </p>
    </div>
  );
}
