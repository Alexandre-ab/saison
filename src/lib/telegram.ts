import type { Prisma, PrismaClient } from "@prisma/client";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { formatPriceEur, getDealPricing, parseSizes } from "@/lib/deals";
import { escapeHtml } from "@/lib/email";
import { getPrisma } from "@/lib/prisma";
import { getSiteBaseUrl } from "@/lib/seo";

const TIMEOUT_MS = 8_000;
const DEFAULT_THRESHOLD = 25;
const MAX_THRESHOLD = 1000;

const telegramDealSelect = {
  id: true,
  title: true,
  brand: true,
  sizes: true,
  originalPriceCents: true,
  promoPriceCents: true,
  lowestPrice30dCents: true,
  promoCode: true,
} satisfies Prisma.DealSelect;

export type TelegramDeal = Prisma.DealGetPayload<{ select: typeof telegramDealSelect }>;

export type TelegramResult = { ok: true } | { ok: false; error: string };

/** Température à partir de laquelle une offre est publiée : entier de 1 à 1000, 25 sinon. */
export function parseTelegramThreshold(raw: string | null | undefined): number {
  const value = raw?.trim() ?? "";
  const threshold = /^\d+$/.test(value) ? Number(value) : DEFAULT_THRESHOLD;
  return threshold >= 1 && threshold <= MAX_THRESHOLD ? threshold : DEFAULT_THRESHOLD;
}

/** Message au format HTML de Telegram. La fiche est le premier lien : c'est elle que Telegram affiche en aperçu. */
export function formatTelegramDealMessage(deal: TelegramDeal, baseUrl: string): string {
  const pricing = getDealPricing(deal);
  const sizes = parseSizes(deal.sizes);
  const link = (path: string, label: string) =>
    `<a href="${escapeHtml(`${baseUrl}${path}`)}">${label}</a>`;
  const discount = pricing.discountPercent > 0 ? ` (−${pricing.discountPercent} %)` : "";

  const details = [
    `<b>${formatPriceEur(deal.promoPriceCents)}</b>${discount}`,
    pricing.savingsCents > 0 &&
      `${pricing.referenceLabel} : <s>${formatPriceEur(pricing.referencePriceCents)}</s>`,
    sizes.length > 0 && `Tailles : ${escapeHtml(sizes.join(", "))}`,
    deal.promoCode && `Code promo : <code>${escapeHtml(deal.promoCode)}</code>`,
  ].filter(Boolean);

  return [
    `<b>${escapeHtml(deal.brand)}</b>\n${escapeHtml(deal.title)}`,
    details.join("\n"),
    `${link(`/deals/${deal.id}`, "Voir la fiche")}\n${link(`/go/${deal.id}?src=social`, "Voir le deal")} (lien affilié)`,
  ].join("\n\n");
}

/** Envoie un message via l'API Bot. Ne lève jamais d'erreur. */
export async function sendTelegramMessage({
  botToken,
  chatId,
  text,
}: {
  botToken: string;
  chatId: string;
  text: string;
}): Promise<TelegramResult> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok ? { ok: true } : { ok: false, error: `Telegram a répondu ${res.status}` };
  } catch (err) {
    return { ok: false, error: `Telegram injoignable (${getErrorName(err)})` };
  }
}

/** Le nom seulement : le message d'une erreur réseau peut contenir l'URL, donc le jeton du bot. */
function getErrorName(err: unknown): string {
  return err instanceof Error ? err.name : "erreur inconnue";
}

/**
 * Publie une seule fois sur Telegram une offre qui atteint le seuil. Sans effet si le bot n'est pas configuré.
 * Ne lève jamais d'erreur : à appeler dans `after`, sans effet sur le vote.
 */
export async function maybePostDealToTelegram(
  dealId: string,
  prismaClient?: PrismaClient
): Promise<void> {
  try {
    const env = await getCloudflareEnv();
    const botToken = env?.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
    const chatId = env?.TELEGRAM_CHAT_ID || process.env.TELEGRAM_CHAT_ID;
    if (!botToken || !chatId) return;

    const threshold = parseTelegramThreshold(
      env?.TELEGRAM_TEMP_THRESHOLD || process.env.TELEGRAM_TEMP_THRESHOLD
    );
    const prisma = prismaClient ?? (await getPrisma());
    const now = new Date();

    // Réservation avant l'envoi : deux votes simultanés ne publient qu'un message
    const { count } = await prisma.deal.updateMany({
      where: {
        id: dealId,
        status: "published",
        telegramPostedAt: null,
        temperature: { gte: threshold },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      data: { telegramPostedAt: now },
    });
    if (count !== 1) return;

    const result = await postDeal(prisma, dealId, botToken, chatId);
    if (result.ok) return;

    console.error(`[telegram] ${result.error}`);
    // Rien n'est parti : un prochain vote pourra réessayer
    await prisma.deal.updateMany({
      where: { id: dealId, telegramPostedAt: now },
      data: { telegramPostedAt: null },
    });
  } catch (err) {
    console.error(`[telegram] Publication impossible (${getErrorName(err)})`);
  }
}

/** Toute erreur devient un résultat : la réservation doit pouvoir être annulée. */
async function postDeal(
  prisma: PrismaClient,
  dealId: string,
  botToken: string,
  chatId: string
): Promise<TelegramResult> {
  try {
    const [deal, baseUrl] = await Promise.all([
      prisma.deal.findUniqueOrThrow({ where: { id: dealId }, select: telegramDealSelect }),
      getSiteBaseUrl(),
    ]);
    return await sendTelegramMessage({
      botToken,
      chatId,
      text: formatTelegramDealMessage(deal, baseUrl),
    });
  } catch (err) {
    return { ok: false, error: `Offre illisible (${getErrorName(err)})` };
  }
}
