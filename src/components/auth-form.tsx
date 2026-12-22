"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { isTurnstileEnabled, TurnstileWidget } from "@/components/turnstile-widget";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RATE_LIMITED_CODE, REGISTER_NEUTRAL_MESSAGE } from "@/lib/auth-schemas";
import { cn, focusOnMount } from "@/lib/utils";

interface AuthFormProps {
  mode: "login" | "register";
  callbackUrl?: string;
}

export function AuthForm({ mode, callbackUrl = "/" }: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [registered, setRegistered] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (isRegister && isTurnstileEnabled && !turnstileToken) {
      setError("Termine la vérification anti-robot avant de continuer.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password, turnstileToken: turnstileToken ?? undefined }),
        });

        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "Impossible de créer le compte.");
          setTurnstileToken(null);
          setTurnstileKey((key) => key + 1);
          return;
        }

        // Pas de connexion automatique : son échec révélerait que l'e-mail est déjà pris
        setRegistered(true);
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(
          result.code === RATE_LIMITED_CODE
            ? "Trop de tentatives. Réessaie dans une minute."
            : "Email ou mot de passe incorrect."
        );
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError("Une erreur est survenue. Réessaie dans un instant.");
    } finally {
      setLoading(false);
    }
  }

  if (registered) {
    return (
      <div className="mx-auto w-full max-w-md space-y-5 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div ref={focusOnMount} tabIndex={-1} className="space-y-2 focus:outline-none">
          <h1 className="text-2xl font-bold tracking-tight">Inscription envoyée</h1>
          <p className="text-sm text-muted">{REGISTER_NEUTRAL_MESSAGE}</p>
        </div>
        <Link href="/login" className={cn(buttonVariants(), "w-full")}>
          Se connecter
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {isRegister ? "Créer un compte" : "Connexion"}
        </h1>
        <p className="text-sm text-muted">
          {isRegister
            ? "Rejoins Saison pour publier, voter et sauvegarder tes coups de cœur."
            : "Retrouve tes deals, tes votes et tes favoris."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister && (
          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-medium text-foreground">
              Pseudo
            </label>
            <Input
              id="name"
              name="name"
              type="text"
              autoComplete="nickname"
              required
              minLength={2}
              maxLength={40}
              placeholder="Ex. Camille"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-foreground">
            Email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="toi@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="text-xs font-medium text-foreground"
          >
            Mot de passe
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={8}
            placeholder="8 caractères minimum"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {!isRegister && (
          <div className="-mt-2 flex justify-end">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 items-center rounded-md text-xs font-medium text-muted underline underline-offset-4 transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-9"
            >
              Mot de passe oublié ?
            </Link>
          </div>
        )}

        {isRegister && <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-hot/25 bg-hot/10 px-3.5 py-2.5 text-xs font-medium text-hot"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading
            ? isRegister
              ? "Création du compte…"
              : "Connexion…"
            : isRegister
              ? "Créer mon compte"
              : "Se connecter"}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-muted">
        {isRegister ? (
          <>
            Déjà un compte ?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Se connecter
            </Link>
          </>
        ) : (
          <>
            Nouveau sur Saison ?{" "}
            <Link
              href="/register"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Créer un compte
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
