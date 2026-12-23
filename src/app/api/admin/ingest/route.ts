import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminUser, parseAdminEmails } from "@/lib/admin";
import { adminGuard, hasIngestBearer, readJson } from "@/lib/admin-api";
import { computeShopUrlKey, stripThirdPartyTracking } from "@/lib/affiliate";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { MAX_FEED_IMAGE_COPIES, mirrorFeedImageToStorage } from "@/lib/feed-image";
import { isSafeFeedUrl } from "@/lib/feed-source-schemas";
import { ingestBatchSchema, isDiscountHighEnough, type IngestItem } from "@/lib/ingest";
import { buildPricePoints } from "@/lib/price-history";
import { getPrisma } from "@/lib/prisma";
import { removeUploadedImage } from "@/lib/upload";

type PrismaClient = Awaited<ReturnType<typeof getPrisma>>;

type Candidate = IngestItem & { cleanUrl: string; shopUrlKey: string };

// 3 paramètres par offre, et D1 en accepte 100 au plus par requête
const LOOKUP_CHUNK = 25;

async function findExistingKeys(prisma: PrismaClient, items: Candidate[]) {
  const externalIds = new Set<string>();
  const shopUrlKeys = new Set<string>();

  for (let i = 0; i < items.length; i += LOOKUP_CHUNK) {
    const chunk = items.slice(i, i + LOOKUP_CHUNK);
    const rows = await prisma.deal.findMany({
      where: {
        OR: [
          { externalId: { in: chunk.map((item) => item.externalId) } },
          { shopUrlKey: { in: chunk.map((item) => item.shopUrlKey) } },
          // Offres antérieures à la migration 0015, sans empreinte
          { shopUrlKey: null, shopUrl: { in: chunk.map((item) => item.cleanUrl) } },
        ],
      },
      select: { externalId: true, shopUrl: true, shopUrlKey: true },
    });
    for (const row of rows) {
      if (row.externalId) externalIds.add(row.externalId);
      const shopUrlKey = row.shopUrlKey ?? computeShopUrlKey(row.shopUrl);
      if (shopUrlKey) shopUrlKeys.add(shopUrlKey);
    }
  }
  return { externalIds, shopUrlKeys };
}

/** Auteur éditorial : admin connecté, sinon premier e-mail ADMIN_EMAILS en base, sinon premier compte. */
async function resolveEditorialAuthorId(
  prisma: PrismaClient,
  adminUserId: string | undefined,
  rawAdminEmails: string | undefined
): Promise<string | null> {
  if (adminUserId) return adminUserId;
  const adminEmails = Array.from(parseAdminEmails(rawAdminEmails));
  const admin = adminEmails.length
    ? await prisma.user.findFirst({
        where: { email: { in: adminEmails } },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      })
    : null;
  if (admin) return admin.id;
  const first = await prisma.user.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  return first?.id ?? null;
}

export async function POST(request: Request) {
  const cfEnv = await getCloudflareEnv();
  const tokenOk = await hasIngestBearer(request);
  const adminUser = tokenOk ? null : await getAdminUser();
  if (!tokenOk && !adminUser) {
    return (await adminGuard()) ?? NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const parsed = ingestBatchSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue ? `${issue.path.join(".")} : ${issue.message}` : "Données invalides." },
      { status: 400 }
    );
  }

  let skippedLowDiscount = 0;
  const candidates: Candidate[] = [];
  for (const item of parsed.data.items) {
    if (!isDiscountHighEnough(item, parsed.data.minDiscount)) {
      skippedLowDiscount++;
      continue;
    }
    const cleanUrl = stripThirdPartyTracking(item.shopUrl);
    const shopUrlKey = computeShopUrlKey(item.shopUrl);
    if (cleanUrl && shopUrlKey) candidates.push({ ...item, cleanUrl, shopUrlKey });
  }

  const prisma = await getPrisma();
  const authorId = await resolveEditorialAuthorId(
    prisma,
    adminUser?.id,
    cfEnv?.ADMIN_EMAILS ?? process.env.ADMIN_EMAILS
  );
  if (!authorId) {
    return NextResponse.json({ error: "Aucun compte éditorial disponible." }, { status: 409 });
  }

  const existing = await findExistingKeys(prisma, candidates);
  let created = 0;
  let skippedDuplicate = 0;
  let imageCopies = 0;

  for (const { cleanUrl, sizes, ...item } of candidates) {
    if (existing.externalIds.has(item.externalId) || existing.shopUrlKeys.has(item.shopUrlKey)) {
      skippedDuplicate++;
      continue;
    }
    // Doublons internes au lot
    existing.externalIds.add(item.externalId);
    existing.shopUrlKeys.add(item.shopUrlKey);

    // Tentatives comptées, réussies ou non : chacune consomme des sous-requêtes
    const canCopyImage = imageCopies < MAX_FEED_IMAGE_COPIES && isSafeFeedUrl(item.imageUrl);
    if (canCopyImage) imageCopies++;
    const image = canCopyImage
      ? await mirrorFeedImageToStorage(item.imageUrl)
      : { url: item.imageUrl, mirrored: false };

    try {
      await prisma.deal.create({
        data: {
          ...item,
          imageUrl: image.url,
          shopUrl: cleanUrl,
          sizes: JSON.stringify(sizes),
          // Jamais publiée ici : les alertes partent à la validation dans `/admin`
          status: "pending",
          source: "feed",
          authorId,
        },
      });
      created++;
    } catch (error) {
      // Offre non créée : sa copie ne servirait à rien
      if (image.mirrored) {
        await removeUploadedImage(image.url.slice("/api/uploads/".length)).catch(() => undefined);
      }
      // Course possible avec un import concurrent (index unique sur externalId)
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        skippedDuplicate++;
        continue;
      }
      throw error;
    }
  }

  // Tous les produits du lot, y compris doublons et petites remises : c'est ce qui suit le prix réel.
  // En dernier : un lot rejoué après une erreur ne compte pas deux fois.
  try {
    await prisma.pricePoint.createMany({ data: buildPricePoints(parsed.data.items, new Date()) });
  } catch (error) {
    console.error("Relevés de prix non enregistrés :", error);
  }

  return NextResponse.json({ created, skippedDuplicate, skippedLowDiscount });
}
