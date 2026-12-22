import type { PrismaClient } from "@prisma/client";
import {
  ALERT_COOLDOWN_MS,
  alertSelect,
  groupMatchedAlertsByUser,
  matchesAlert,
  type AlertDeal,
  type AlertDigest,
  type AlertWithUser,
} from "@/lib/alerts";
import { sendAlertDigestEmail } from "@/lib/email";
import { getPrisma } from "@/lib/prisma";
import { getSiteBaseUrl } from "@/lib/seo";

const BATCH_SIZE = 500;

function logFailure(step: string, err: unknown) {
  console.error(`[alertes] ${step} (${err instanceof Error ? err.name : "erreur inconnue"})`);
}

/** Alertes actives déclenchées par ces offres, lues par lots, hors membres non vérifiés ou déjà prévenus. */
async function findMatchingAlerts(
  prisma: PrismaClient,
  deals: AlertDeal[],
  cooldownStart: Date
): Promise<AlertWithUser[]> {
  const matched: AlertWithUser[] = [];
  let lastId = "";
  for (;;) {
    const batch = await prisma.alert.findMany({
      where: {
        id: { gt: lastId },
        active: true,
        user: {
          emailVerifiedAt: { not: null },
          // Toutes ses alertes comptent, même celles mises en pause depuis le dernier envoi
          alerts: { none: { lastNotifiedAt: { gt: cooldownStart } } },
        },
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: {
        ...alertSelect,
        userId: true,
        user: { select: { name: true, email: true, emailVerifiedAt: true } },
      },
    });
    matched.push(...batch.filter((alert) => deals.some((deal) => matchesAlert(deal, alert))));
    if (batch.length < BATCH_SIZE) return matched;
    lastId = batch.at(-1)!.id;
  }
}

/** Réserve l'heure d'envoi avant d'écrire : deux publications simultanées n'envoient qu'un e-mail. */
async function sendDigest(
  prisma: PrismaClient,
  userId: string,
  { user, deals, alerts }: AlertDigest,
  baseUrl: string,
  now: Date,
  cooldownStart: Date
): Promise<void> {
  const { count } = await prisma.alert.updateMany({
    where: {
      id: { in: alerts.map(({ id }) => id) },
      user: { id: userId, alerts: { none: { lastNotifiedAt: { gt: cooldownStart } } } },
    },
    data: { lastNotifiedAt: now },
  });
  if (count === 0) return;

  const result = await sendAlertDigestEmail({ to: user.email, name: user.name, deals, baseUrl });
  if (result.ok && !result.skipped) return;

  // Rien n'est parti : la réservation est annulée
  for (const { id, lastNotifiedAt } of alerts) {
    await prisma.alert.updateMany({ where: { id, lastNotifiedAt: now }, data: { lastNotifiedAt } });
  }
}

/**
 * Prévient par e-mail les membres dont une alerte correspond à ces offres publiées.
 * Ne lève jamais d'erreur : à appeler dans `after`, sans effet sur la publication.
 */
export async function notifyMatchingAlerts(
  deals: AlertDeal[],
  prismaClient?: PrismaClient,
  now: Date = new Date()
): Promise<void> {
  if (deals.length === 0) return;
  try {
    const prisma = prismaClient ?? (await getPrisma());
    const cooldownStart = new Date(now.getTime() - ALERT_COOLDOWN_MS);
    const alerts = await findMatchingAlerts(prisma, deals, cooldownStart);
    const digests = groupMatchedAlertsByUser(deals, alerts, now);
    if (digests.size === 0) return;

    const baseUrl = await getSiteBaseUrl();
    // Un membre après l'autre, pour ménager la limite de fréquence de Resend
    for (const [userId, digest] of digests) {
      try {
        await sendDigest(prisma, userId, digest, baseUrl, now, cooldownStart);
      } catch (err) {
        logFailure("Envoi impossible", err);
      }
    }
  } catch (err) {
    logFailure("Recherche impossible", err);
  }
}
