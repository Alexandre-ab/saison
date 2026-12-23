import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn(), getPrisma: vi.fn() }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));
vi.mock("@/lib/prisma", () => ({ getPrisma: mocks.getPrisma }));
// Évite de charger Auth.js : seule la voie Bearer est testée ici
vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: async () => null }));

import { computeShopUrlKey } from "@/lib/affiliate";
import { MAX_FEED_IMAGE_COPIES } from "@/lib/feed-image";
import { createTestDb } from "@/lib/test-db";
import { POST } from "./route";

const INGEST_SECRET = "secret-de-test-assez-long";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const bucket = { put: vi.fn(), delete: vi.fn() };
const fetchMock = vi.fn();

describe("POST /api/admin/ingest", () => {
  let db: ReturnType<typeof createTestDb>;

  beforeAll(async () => {
    db = createTestDb();
    await db.prisma.user.create({
      data: { id: "admin", name: "Admin", email: "admin@example.com", passwordHash: "x" },
    });
  });
  afterAll(() => db?.cleanup());

  beforeEach(async () => {
    await db.prisma.deal.deleteMany();
    bucket.put.mockReset().mockResolvedValue(null);
    bucket.delete.mockReset().mockResolvedValue(undefined);
    fetchMock.mockReset().mockImplementation(async () => new Response(JPEG));
    mocks.getPrisma.mockResolvedValue(db.prisma);
    mocks.getCloudflareEnv.mockResolvedValue({ INGEST_SECRET, UPLOADS_BUCKET: bucket });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const item = (i: number) => ({
    externalId: `test:${i}`,
    title: `Produit ${i}`,
    brand: "Kova Studio",
    category: "sneakers",
    originalPrice: 200,
    promoPrice: 100,
    shopUrl: `https://shop.example.com/p/${i}`,
    imageUrl: `https://cdn.example.com/${i}.jpg`,
  });
  const ingest = (count: number) => ingestItems(Array.from({ length: count }, (_, i) => item(i)));
  const ingestItems = async (items: ReturnType<typeof item>[]) => {
    const res = await POST(
      new Request("https://saison.example/api/admin/ingest", {
        method: "POST",
        headers: { Authorization: `Bearer ${INGEST_SECRET}`, "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      })
    );
    return { status: res.status, body: await res.json() };
  };
  const countCopied = () => db.prisma.deal.count({ where: { imageUrl: { startsWith: "/api/uploads/" } } });

  it("copie au plus 10 images par appel et ne recopie pas les doublons", async () => {
    expect(await ingest(12)).toEqual({
      status: 200,
      body: { created: 12, skippedDuplicate: 0, skippedLowDiscount: 0 },
    });
    expect(bucket.put).toHaveBeenCalledTimes(MAX_FEED_IMAGE_COPIES);
    expect(await countCopied()).toBe(MAX_FEED_IMAGE_COPIES);

    expect((await ingest(12)).body).toMatchObject({ created: 0, skippedDuplicate: 12 });
    expect(bucket.put).toHaveBeenCalledTimes(MAX_FEED_IMAGE_COPIES);
  });

  it("importe quand même si les images sont injoignables, en 10 tentatives au plus", async () => {
    vi.spyOn(console, "warn").mockReturnValue(undefined);
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect((await ingest(12)).body).toMatchObject({ created: 12 });
    expect(fetchMock).toHaveBeenCalledTimes(MAX_FEED_IMAGE_COPIES);
    expect(await countCopied()).toBe(0);
  });

  it("supprime la copie si l'offre a été créée entre-temps par un autre import", async () => {
    const { externalId, title, brand, category, shopUrl, imageUrl } = item(0);
    fetchMock.mockImplementation(async () => {
      await db.prisma.deal.create({
        data: {
          externalId, title, brand, category, shopUrl, imageUrl,
          originalPriceCents: 20000, promoPriceCents: 10000, authorId: "admin",
        },
      });
      return new Response(JPEG);
    });
    expect((await ingest(1)).body).toMatchObject({ created: 0, skippedDuplicate: 1 });
    expect(bucket.delete).toHaveBeenCalledExactlyOnceWith(bucket.put.mock.calls[0]![0]);
  });

  describe("doublons par URL marchande", () => {
    // Bien au-delà des 50 octets acceptés par D1 dans un motif LIKE
    const longUrl = `https://shop.example.com/fr/${"basket-running-homme-".repeat(5)}.html?color=noir`;
    const withUrl = (i: number, shopUrl: string) => ({ ...item(i), shopUrl });
    const createDeal = (shopUrl: string, shopUrlKey: string | null) => {
      const { title, brand, category, imageUrl } = item(0);
      return db.prisma.deal.create({
        data: {
          title, brand, category, imageUrl, shopUrl, shopUrlKey,
          originalPriceCents: 20000, promoPriceCents: 10000, authorId: "admin",
        },
      });
    };

    it("reconnaît une URL longue sous un autre identifiant, dans le lot puis d'un lot à l'autre", async () => {
      const tracked = `${longUrl}&utm_source=flux`;
      expect((await ingestItems([withUrl(1, longUrl), withUrl(2, tracked)])).body).toMatchObject({
        created: 1,
        skippedDuplicate: 1,
      });
      expect(await db.prisma.deal.findFirstOrThrow()).toMatchObject({
        externalId: "test:1",
        shopUrl: longUrl,
        shopUrlKey: computeShopUrlKey(longUrl),
      });
      expect((await ingestItems([withUrl(3, tracked)])).body).toMatchObject({ created: 0, skippedDuplicate: 1 });
    });

    it("garde deux produits dont l'URL ne diffère que par un paramètre", async () => {
      const other = longUrl.replace("noir", "blanc");
      expect((await ingestItems([withUrl(1, longUrl), withUrl(2, other)])).body).toMatchObject({ created: 2 });
    });

    it("reconnaît l'offre d'un membre publiée avec des tags de suivi", async () => {
      const shared = `${longUrl}&utm_source=insta`;
      await createDeal(shared, computeShopUrlKey(shared));
      expect((await ingestItems([withUrl(1, longUrl)])).body).toMatchObject({ created: 0, skippedDuplicate: 1 });
    });

    it("reconnaît une offre enregistrée avant l'ajout de l'empreinte", async () => {
      await createDeal(longUrl, null);
      expect((await ingestItems([withUrl(1, longUrl)])).body).toMatchObject({ created: 0, skippedDuplicate: 1 });
    });
  });
});
