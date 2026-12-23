import { after, NextResponse } from "next/server";
import { isAdminUser } from "@/lib/admin";
import { computeShopUrlKey } from "@/lib/affiliate";
import { alertDealSelect } from "@/lib/alerts";
import { notifyMatchingAlerts } from "@/lib/alerts-notify";
import { getCurrentUser } from "@/lib/auth-helpers";
import { createDealSchema } from "@/lib/deal-schemas";
import { getUserFavoriteIds, getUserSizes, getUserVotesMap } from "@/lib/deals-queries";
import { FEED_PAGE_SIZE, parseFeedFilters } from "@/lib/feed-filters";
import { parseFeedCursor, queryFeedDealsPage, serializeFeedPage } from "@/lib/feed-sql";
import { getInitialDealStatus, MAX_PENDING_DEALS_PER_USER } from "@/lib/moderation";
import { buildPricePoints } from "@/lib/price-history";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientIp, getClientRateLimitKey } from "@/lib/rate-limit";
import { TURNSTILE_ERROR, verifyTurnstileToken } from "@/lib/turnstile";
import { resolveEffectiveUserSizes } from "@/lib/user-sizes";
import {
  MAX_IMAGE_BYTES,
  removeUploadedImage,
  saveUploadedImage,
  validateUploadedImage,
} from "@/lib/upload";

const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 256 * 1024;

function readStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function readNumberField(formData: FormData, key: string): number {
  const raw = readStringField(formData, key).replace(",", ".");
  return Number(raw);
}

/** Page suivante du fil (« Voir plus »), avec les mêmes filtres que l'accueil. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filters = parseFeedFilters(Object.fromEntries(searchParams));
  const cursor = parseFeedCursor(searchParams.get("cursor"));
  const now = new Date();

  try {
    const [user, prisma] = await Promise.all([getCurrentUser(), getPrisma()]);
    const page = await queryFeedDealsPage(prisma, filters, {
      cursor,
      limit: FEED_PAGE_SIZE,
      now,
      mySizes: resolveEffectiveUserSizes({
        userSizes: await getUserSizes(user?.id),
        explicitSize: filters.size,
        disableMySizes: filters.mySizes === false,
      }),
    });
    const dealIds = page.deals.map((deal) => deal.id);
    const [favoriteIds, userVotes] = await Promise.all([
      getUserFavoriteIds(user?.id, dealIds),
      getUserVotesMap(user?.id, dealIds),
    ]);

    return NextResponse.json(serializeFeedPage({ ...page, favoriteIds, userVotes, now }), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible de charger les offres pour le moment." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connecte-toi pour publier un deal." },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "deal", user.id));
  if (limited) return limited;

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Requête trop volumineuse (5 Mo max pour la photo)." },
      { status: 413 }
    );
  }

  // Avant la lecture de la photo : un envoi refusé ne laisse aucun fichier
  let status: ReturnType<typeof getInitialDealStatus>;
  try {
    const prisma = await getPrisma();
    const [publishedCount, isAdmin] = await Promise.all([
      prisma.deal.count({ where: { authorId: user.id, status: "published" } }),
      isAdminUser(user),
    ]);
    status = getInitialDealStatus(publishedCount, isAdmin);
    if (
      status === "pending" &&
      (await prisma.deal.count({ where: { authorId: user.id, status: "pending" } })) >=
        MAX_PENDING_DEALS_PER_USER
    ) {
      return NextResponse.json(
        { error: `Tu as déjà ${MAX_PENDING_DEALS_PER_USER} offres en attente de validation.` },
        { status: 429 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le deal pour le moment." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format de formulaire invalide." },
      { status: 400 }
    );
  }

  const imageEntry = formData.get("image");
  if (!(imageEntry instanceof File)) {
    return NextResponse.json(
      { error: "Ajoute une photo du produit." },
      { status: 400 }
    );
  }

  const sizes = formData
    .getAll("sizes")
    .filter((entry): entry is string => typeof entry === "string");

  const parsed = createDealSchema.safeParse({
    title: readStringField(formData, "title"),
    brand: readStringField(formData, "brand"),
    category: readStringField(formData, "category"),
    language: readStringField(formData, "language") || "fr",
    sizes,
    originalPrice: readNumberField(formData, "originalPrice"),
    promoPrice: readNumberField(formData, "promoPrice"),
    lowestPrice30d: readStringField(formData, "lowestPrice30d"),
    shopUrl: readStringField(formData, "shopUrl"),
    promoCode: readStringField(formData, "promoCode"),
    expiresAt: readStringField(formData, "expiresAt"),
  });

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Données invalides.";
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  const imageCheck = await validateUploadedImage(imageEntry);
  if (!imageCheck.ok) {
    return NextResponse.json({ error: imageCheck.error }, { status: 400 });
  }

  const turnstile = await verifyTurnstileToken(
    readStringField(formData, "turnstileToken"),
    getClientIp(request)
  );
  if (!turnstile.ok) {
    return NextResponse.json({ error: TURNSTILE_ERROR }, { status: 400 });
  }

  let savedImage: { filename: string; publicUrl: string };
  try {
    savedImage = await saveUploadedImage(imageCheck.buffer, imageCheck.ext);
  } catch (err) {
    const isR2Missing = err instanceof Error && err.message === "R2_NOT_CONFIGURED";
    return NextResponse.json(
      {
        error: isR2Missing
          ? "L'upload de photos nécessite l'activation de Cloudflare R2."
          : "Impossible d'enregistrer la photo pour le moment.",
      },
      { status: isR2Missing ? 503 : 500 }
    );
  }

  try {
    const prisma = await getPrisma();
    const deal = await prisma.deal.create({
      data: {
        title: parsed.data.title,
        brand: parsed.data.brand,
        category: parsed.data.category,
        language: parsed.data.language,
        sizes: JSON.stringify(parsed.data.sizes),
        originalPriceCents: parsed.data.originalPriceCents,
        promoPriceCents: parsed.data.promoPriceCents,
        lowestPrice30dCents: parsed.data.lowestPrice30dCents,
        shopUrl: parsed.data.shopUrl,
        shopUrlKey: computeShopUrlKey(parsed.data.shopUrl),
        promoCode: parsed.data.promoCode,
        imageUrl: savedImage.publicUrl,
        expiresAt: parsed.data.expiresAt,
        authorId: user.id,
        status,
      },
      select: alertDealSelect,
    });
    try {
      await prisma.pricePoint.createMany({ data: buildPricePoints([parsed.data], new Date()) });
    } catch (error) {
      console.error("Relevé de prix non enregistré :", error);
    }
    if (status === "published") after(() => notifyMatchingAlerts([deal], prisma));

    return NextResponse.json({ id: deal.id, status }, { status: 201 });
  } catch {
    await removeUploadedImage(savedImage.filename);
    return NextResponse.json(
      { error: "Impossible d'enregistrer le deal pour le moment." },
      { status: 500 }
    );
  }
}
