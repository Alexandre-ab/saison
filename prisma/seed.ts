import { PrismaClient } from "@prisma/client";
import { computeShopUrlKey } from "../src/lib/affiliate";
import { recountDealComments } from "../src/lib/comment-db";
import { computeHotScore } from "../src/lib/feed-filters";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function main() {
  const now = Date.now();
  const demoPasswordHash = hashPassword("saison123");
  const emailVerifiedAt = new Date(now);

  const camille = await prisma.user.upsert({
    where: { email: "camille@saison.local" },
    update: { passwordHash: demoPasswordHash, emailVerifiedAt },
    create: {
      name: "Camille",
      email: "camille@saison.local",
      passwordHash: demoPasswordHash,
      emailVerifiedAt,
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: "alex@saison.local" },
    update: { passwordHash: demoPasswordHash, emailVerifiedAt },
    create: {
      name: "Alex",
      email: "alex@saison.local",
      passwordHash: demoPasswordHash,
      emailVerifiedAt,
    },
  });

  await prisma.deal.deleteMany({});

  const deals = [
    {
      title: "Mesh Runner Cream & Sage — Fin de saison",
      brand: "Kova Studio",
      category: "sneakers",
      language: "fr",
      sizes: JSON.stringify(["39", "40", "41", "42", "43", "44"]),
      originalPriceCents: 16500,
      promoPriceCents: 9900,
      shopUrl: "https://example.com/deals/mesh-runner-cream-sage",
      promoCode: "SAISON20",
      imageUrl: "/deals/sneaker-runner.jpg",
      expiresAt: new Date(now + 2 * DAY),
      temperature: 34,
      authorId: camille.id,
    },
    {
      title: "Boxy Heavyweight Hoodie — Washed Sand (500gsm)",
      brand: "Sable Club",
      category: "streetwear",
      language: "en",
      sizes: JSON.stringify(["S", "M", "L", "XL"]),
      originalPriceCents: 13500,
      promoPriceCents: 7900,
      shopUrl: "https://example.com/deals/boxy-heavyweight-hoodie",
      promoCode: "SAND15",
      imageUrl: "/deals/streetwear-hoodie.jpg",
      expiresAt: new Date(now + 18 * HOUR),
      temperature: 28,
      authorId: alex.id,
    },
    {
      title: "Manteau laine double-face — Camel",
      brand: "Maison Véra",
      category: "luxe",
      language: "fr",
      sizes: JSON.stringify(["S", "M", "L"]),
      originalPriceCents: 49000,
      promoPriceCents: 26900,
      shopUrl: "https://example.com/deals/manteau-laine-camel",
      promoCode: null,
      imageUrl: "/deals/luxe-coat.jpg",
      expiresAt: new Date(now + 4 * DAY),
      temperature: 16,
      authorId: camille.id,
    },
    {
      title: "Low-Top Suede & Chalk Court Trainer — Gum Sole",
      brand: "Atelier Nord",
      category: "sneakers",
      language: "en",
      sizes: JSON.stringify(["38", "39", "41", "42", "43"]),
      originalPriceCents: 14500,
      promoPriceCents: 9400,
      shopUrl: "https://example.com/deals/low-top-court-trainer",
      promoCode: "EXTRA10",
      imageUrl: "/deals/sneaker-low-leather.jpg",
      expiresAt: new Date(now + 3 * DAY),
      temperature: 14,
      authorId: alex.id,
    },
    {
      title: "Cabas structuré cuir grainé — Espresso",
      brand: "Monolith",
      category: "accessoires",
      language: "fr",
      sizes: JSON.stringify(["Taille unique"]),
      originalPriceCents: 28000,
      promoPriceCents: 18200,
      shopUrl: "https://example.com/deals/cabas-cuir-espresso",
      promoCode: "PRIVEE15",
      imageUrl: "/deals/accessoire-tote.jpg",
      expiresAt: new Date(now + 6 * HOUR),
      temperature: 8,
      authorId: camille.id,
    },
    {
      title: "Cropped Canvas Workwear Jacket — Olive Brown",
      brand: "Rive Studio",
      category: "streetwear",
      language: "en",
      sizes: JSON.stringify(["M", "L", "XL"]),
      originalPriceCents: 19500,
      promoPriceCents: 12900,
      shopUrl: "https://example.com/deals/canvas-workwear-jacket",
      promoCode: null,
      imageUrl: "/deals/streetwear-jacket.jpg",
      expiresAt: new Date(now + 5 * DAY),
      temperature: 0,
      authorId: alex.id,
    },
    {
      title: "Veste coupe-vent technique Trail Lite — Ripstop",
      brand: "Pace Lab",
      category: "sport",
      language: "fr",
      sizes: JSON.stringify(["S", "M", "L", "XL"]),
      originalPriceCents: 16000,
      promoPriceCents: 11200,
      shopUrl: "https://example.com/deals/veste-trail-lite",
      promoCode: "RUN10",
      imageUrl: "/deals/sport-shell.jpg",
      expiresAt: new Date(now + 2 * DAY),
      temperature: -4,
      authorId: camille.id,
    },
    {
      title: "Pull col rond cachemire & mérinos — Écru (Vente flash)",
      brand: "Atelier Nord",
      category: "luxe",
      language: "fr",
      sizes: JSON.stringify(["XS", "S", "M"]),
      originalPriceCents: 24000,
      promoPriceCents: 13900,
      shopUrl: "https://example.com/deals/pull-cachemire-ecru",
      promoCode: null,
      imageUrl: "/deals/luxe-knit.jpg",
      expiresAt: new Date(now - 12 * HOUR),
      temperature: 19,
      authorId: alex.id,
    },
  ];

  const createdAt = new Date(now);
  await prisma.deal.createMany({
    data: deals.map((d) => ({
      ...d,
      createdAt,
      shopUrlKey: computeShopUrlKey(d.shopUrl),
      hotScore: computeHotScore(d.temperature, createdAt, now),
    })),
  });

  const firstDeal = await prisma.deal.findFirst({
    where: { title: deals[0]!.title },
    select: { id: true },
  });
  const secondDeal = await prisma.deal.findFirst({
    where: { title: deals[1]!.title },
    select: { id: true },
  });

  if (firstDeal) {
    await prisma.comment.createMany({
      data: [
        {
          dealId: firstDeal.id,
          userId: alex.id,
          body: "Taille normalement, pris en 42 et le code SAISON20 passe bien au panier.",
        },
      ],
    });
    await recountDealComments(prisma, firstDeal.id);
  }

  if (secondDeal) {
    await prisma.comment.createMany({
      data: [
        {
          dealId: secondDeal.id,
          userId: camille.id,
          body: "Heavyweight fabric feels super clean, boxy fit so stick to your usual size.",
        },
      ],
    });
    await recountDealComments(prisma, secondDeal.id);
  }

  console.log(`Seed terminé : ${deals.length} deals insérés.`);
}

main()
  .catch((err) => {
    console.error("Erreur lors du seed :", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
