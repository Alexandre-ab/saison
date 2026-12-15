"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });

        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "Impossible de créer le compte.");
          return;
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Email ou mot de passe incorrect.");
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
