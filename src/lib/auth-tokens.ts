import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { loginSchema } from "@/lib/auth-schemas";
import { sendPasswordResetEmail, sendVerificationEmail, type EmailResult } from "@/lib/email";

export const AUTH_TOKEN_TTL_MS = 60 * 60 * 1000;

/** Délai minimal entre deux liens du même usage pour un même membre. */
export const AUTH_TOKEN_COOLDOWN_MS = 2 * 60 * 1000;

export type AuthTokenPurpose = "verify_email" | "reset_password";

export const INVALID_TOKEN_MESSAGE = "Ce lien est invalide, expiré ou déjà utilisé.";

/** Forme d'un jeton issu de `generateRawAuthToken` (32 octets en base64url). */
export const authTokenSchema = z
  .string(INVALID_TOKEN_MESSAGE)
  .regex(/^[A-Za-z0-9_-]{43}$/, INVALID_TOKEN_MESSAGE);

export const forgotPasswordSchema = z.object(
  { email: loginSchema.shape.email, turnstileToken: z.string().optional() },
  "Requête invalide."
);

export const resetPasswordSchema = z.object(
  { token: authTokenSchema, password: loginSchema.shape.password },
  "Requête invalide."
);

export const verifyEmailSchema = z.object({ token: authTokenSchema }, "Requête invalide.");

export function generateRawAuthToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAuthToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Crée un jeton valable 1 h ; les anciens jetons non utilisés du même usage sont révoqués.
 * Moins de 2 min après le précédent, rien n'est créé et l'ancien lien reste valable.
 */
export async function issueAuthToken(
  prisma: PrismaClient,
  userId: string,
  purpose: AuthTokenPurpose,
  now: Date = new Date()
): Promise<{ throttled: true } | { throttled: false; rawToken: string; expiresAt: Date }> {
  const recent = await prisma.authToken.findFirst({
    where: { userId, purpose, createdAt: { gt: new Date(now.getTime() - AUTH_TOKEN_COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return { throttled: true };

  const rawToken = generateRawAuthToken();
  const expiresAt = new Date(now.getTime() + AUTH_TOKEN_TTL_MS);

  await prisma.authToken.deleteMany({ where: { userId, purpose, usedAt: null } });
  await prisma.authToken.create({
    data: { userId, purpose, tokenHash: hashAuthToken(rawToken), expiresAt, createdAt: now },
    select: { id: true },
  });
  return { throttled: false, rawToken, expiresAt };
}

/** Utilise un jeton une seule fois : la condition de l'`UPDATE` départage deux requêtes simultanées. */
export async function consumeAuthToken(
  prisma: PrismaClient,
  rawToken: string,
  purpose: AuthTokenPurpose,
  now: Date = new Date()
): Promise<{ ok: true; userId: string } | { ok: false }> {
  const token = await prisma.authToken.findUnique({
    where: { tokenHash: hashAuthToken(rawToken) },
    select: { id: true, userId: true },
  });
  if (!token) return { ok: false };

  const { count } = await prisma.authToken.updateMany({
    where: { id: token.id, purpose, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  return count === 1 ? { ok: true, userId: token.userId } : { ok: false };
}

/** Émet un jeton et envoie le lien correspondant. Ne lève jamais d'erreur (appelable dans `after`). */
export async function sendAuthLink(
  prisma: PrismaClient,
  user: { id: string; email: string },
  purpose: AuthTokenPurpose,
  baseUrl: string
): Promise<EmailResult | { ok: false; throttled: true }> {
  try {
    const token = await issueAuthToken(prisma, user.id, purpose);
    if (token.throttled) return { ok: false, throttled: true };

    const { rawToken } = token;
    const to = user.email;
    return purpose === "verify_email"
      ? await sendVerificationEmail({ to, verifyUrl: `${baseUrl}/verify-email?token=${rawToken}` })
      : await sendPasswordResetEmail({ to, resetUrl: `${baseUrl}/reset-password?token=${rawToken}` });
  } catch (err) {
    const error = `Lien non créé (${err instanceof Error ? err.name : "erreur inconnue"})`;
    console.error(`[email] ${error}`);
    return { ok: false, error };
  }
}
