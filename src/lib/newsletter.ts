import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { alertDealSelect } from "@/lib/alerts";
import { loginSchema } from "@/lib/auth-schemas";
import { authTokenSchema, generateRawAuthToken, hashAuthToken, INVALID_TOKEN_MESSAGE } from "@/lib/auth-tokens";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { sendNewsletterConfirmEmail, sendNewsletterDailyEmail } from "@/lib/email";

export const NEWSLETTER_CONFIRM_TTL_MS = 24 * 60 * 60 * 1000;
/** Moins de 24 h : une tâche quotidienne lancée un peu plus tôt que la veille ne saute personne. */
export const NEWSLETTER_MIN_INTERVAL_MS = 20 * 60 * 60 * 1000;
export const NEWSLETTER_DEALS_COUNT = 10;
/** Deux requêtes D1 au plus par abonné et quatre par lot, or le plan gratuit Cloudflare en accepte 50 par appel. */
export const NEWSLETTER_BATCH_SIZE = 20;

/** Même réponse que l'adresse soit déjà inscrite ou non. */
export const NEWSLETTER_NEUTRAL_MESSAGE =
  "Si cette adresse n'est pas encore inscrite, un lien de confirmation valable 24 heures vient de lui être envoyé. Pense à vérifier tes courriers indésirables.";

// --- Validation ---

export const newsletterSubscribeSchema = z.object(
  { email: loginSchema.shape.email, turnstileToken: z.string().optional() },
  "Requête invalide."
);

export const newsletterTokenSchema = z.object({ token: authTokenSchema }, "Requête invalide.");

/** Forme d'un jeton issu de `signUnsubscribeToken` : `unsub:<id>:<HMAC-SHA256 en base64url>`. */
export const unsubscribeTokenSchema = z
  .string(INVALID_TOKEN_MESSAGE)
  .regex(/^unsub:[A-Za-z0-9_-]{1,64}:[A-Za-z0-9_-]{43}$/, INVALID_TOKEN_MESSAGE);

export const newsletterUnsubscribeSchema = z.object(
  { token: unsubscribeTokenSchema },
  "Requête invalide."
);

// --- Jeton de désinscription ---

/** Clé de signature des liens de désinscription. */
export async function getNewsletterSecret(): Promise<string> {
  const secret = (await getCloudflareEnv())?.AUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET manquant");
  return secret;
}

/** Jeton signé et sans date limite : le lien fonctionne dans chaque e-mail, sans jeton en clair en base. */
export function signUnsubscribeToken(subscriberId: string, secret: string): string {
  const payload = `unsub:${subscriberId}`;
  return `${payload}:${createHmac("sha256", secret).update(payload).digest("base64url")}`;
}

/** Identifiant de l'abonné, ou `null` si la signature ne correspond pas. */
export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  if (!unsubscribeTokenSchema.safeParse(token).success) return null;
  const subscriberId = token.split(":")[1]!;
  const given = Buffer.from(token);
  const expected = Buffer.from(signUnsubscribeToken(subscriberId, secret));
  return given.length === expected.length && timingSafeEqual(given, expected) ? subscriberId : null;
}

// --- Inscription ---

/** Met l'adresse en attente et renvoie le jeton de confirmation, ou `null` si elle est déjà confirmée. */
export async function createPendingSubscription(
  prisma: PrismaClient,
  email: string,
  secret: string,
  now: Date = new Date()
): Promise<string | null> {
  const rawToken = generateRawAuthToken();
  const pending = {
    status: "pending",
    confirmTokenHash: hashAuthToken(rawToken),
    confirmExpiresAt: new Date(now.getTime() + NEWSLETTER_CONFIRM_TTL_MS),
  };

  const { count } = await prisma.newsletterSubscriber.updateMany({
    where: { email, status: { not: "confirmed" } },
    data: pending,
  });
  if (count === 1) return rawToken;

  const id = randomUUID();
  try {
    await prisma.newsletterSubscriber.create({
      data: { ...pending, id, email, unsubscribeTokenHash: hashAuthToken(signUnsubscribeToken(id, secret)) },
      select: { id: true },
    });
    return rawToken;
  } catch (err) {
    // Déjà confirmée, ou créée à l'instant par une demande simultanée
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return null;
    throw err;
  }
}

/** Inscrit l'adresse et envoie le lien de confirmation. */
export async function requestSubscription(
  prisma: PrismaClient,
  email: string,
  baseUrl: string,
  secret: string
): Promise<void> {
  const token = await createPendingSubscription(prisma, email, secret);
  if (!token) return;
  await sendNewsletterConfirmEmail({
    to: email,
    confirmUrl: `${baseUrl}/newsletter/confirm?token=${token}`,
  });
}

/** Utilise le jeton une seule fois. Faux s'il est inconnu, expiré ou déjà utilisé. */
export async function confirmSubscription(
  prisma: PrismaClient,
  rawToken: string,
  now: Date = new Date()
): Promise<boolean> {
  const { count } = await prisma.newsletterSubscriber.updateMany({
    where: {
      confirmTokenHash: hashAuthToken(rawToken),
      status: "pending",
      confirmExpiresAt: { gt: now },
    },
    data: { status: "confirmed", confirmedAt: now, confirmTokenHash: null, confirmExpiresAt: null },
  });
  return count === 1;
}

/** Désinscrit l'abonné ; sans effet s'il l'est déjà ou n'existe plus. */
export async function unsubscribe(prisma: PrismaClient, subscriberId: string): Promise<void> {
  await prisma.newsletterSubscriber.updateMany({
    where: { id: subscriberId },
    data: { status: "unsubscribed", confirmTokenHash: null, confirmExpiresAt: null },
  });
}

// --- Envoi quotidien ---

/** Abonnés confirmés qui n'ont rien reçu depuis 20 h. */
export function buildEligibleSubscriberWhere(now: Date): Prisma.NewsletterSubscriberWhereInput {
  const cutoff = new Date(now.getTime() - NEWSLETTER_MIN_INTERVAL_MS);
  return { status: "confirmed", OR: [{ lastSentAt: null }, { lastSentAt: { lt: cutoff } }] };
}

export interface NewsletterReport {
  dealsCount: number;
  sent: number;
  /** Abonnés déjà servis il y a moins de 20 h, pris par un envoi simultané ou e-mails désactivés. */
  skipped: number;
  failed: number;
  /** Abonnés confirmés encore à servir aujourd'hui, adresses en échec comprises. */
  remaining: number;
}

/** Envoie la sélection du jour à 20 abonnés au plus : à rappeler tant que `remaining` n'est pas nul. */
export async function sendDailyNewsletter(
  prisma: PrismaClient,
  baseUrl: string,
  secret: string,
  now: Date = new Date()
): Promise<NewsletterReport> {
  const deals = await prisma.deal.findMany({
    where: { status: "published", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    orderBy: [{ hotScore: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: NEWSLETTER_DEALS_COUNT,
    select: alertDealSelect,
  });
  const report: NewsletterReport = { dealsCount: deals.length, sent: 0, skipped: 0, failed: 0, remaining: 0 };
  if (deals.length === 0) return report;

  const eligible = buildEligibleSubscriberWhere(now);
  const [subscribers, recentlySent] = await Promise.all([
    prisma.newsletterSubscriber.findMany({
      where: eligible,
      // Un envoi raté met `updatedAt` à jour : une adresse en échec ne bloque pas les suivantes
      orderBy: { updatedAt: "asc" },
      take: NEWSLETTER_BATCH_SIZE,
      select: { id: true, email: true, lastSentAt: true },
    }),
    prisma.newsletterSubscriber.count({ where: { status: "confirmed", NOT: eligible } }),
  ]);
  report.skipped = recentlySent;

  // Un abonné après l'autre, pour ménager la limite de fréquence de Resend
  for (const { id, email, lastSentAt } of subscribers) {
    try {
      // Réservation avant l'envoi : deux appels simultanés n'écrivent qu'une fois à chacun
      const { count } = await prisma.newsletterSubscriber.updateMany({
        where: { id, ...eligible },
        data: { lastSentAt: now },
      });
      if (count === 0) {
        report.skipped++;
        continue;
      }

      const token = signUnsubscribeToken(id, secret);
      const result = await sendNewsletterDailyEmail({
        to: email,
        deals,
        baseUrl,
        unsubscribeUrl: `${baseUrl}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
      });
      if (result.ok && !result.skipped) {
        report.sent++;
        continue;
      }

      // Rien n'est parti : la réservation est annulée
      if (result.ok) report.skipped++;
      else report.failed++;
      await prisma.newsletterSubscriber.updateMany({
        where: { id, lastSentAt: now },
        data: { lastSentAt },
      });
    } catch (err) {
      report.failed++;
      console.error(`[newsletter] Envoi impossible (${err instanceof Error ? err.name : "erreur inconnue"})`);
    }
  }
  report.remaining = await prisma.newsletterSubscriber.count({ where: eligible });
  return report;
}
