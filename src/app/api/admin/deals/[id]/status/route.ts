import { after, NextResponse } from "next/server";
import { adminGuard, readJson } from "@/lib/admin-api";
import { alertDealSelect } from "@/lib/alerts";
import { notifyMatchingAlerts } from "@/lib/alerts-notify";
import { moderationStatusSchema } from "@/lib/ingest";
import { getPrisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await adminGuard();
  if (denied) return denied;

  const parsed = moderationStatusSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
  }

  const { id } = await context.params;
  const { status, clearExpiration } = parsed.data;
  const data = {
    status,
    ...(status === "published" && clearExpiration ? { expiresAt: null } : {}),
  };
  const prisma = await getPrisma();
  // Une offre signalée a déjà été publiée : « Clore » ou la republier ne relance pas les alertes
  const newDeal =
    status === "published"
      ? await prisma.deal.findFirst({
          where: { id, status: { not: "published" }, reports: { none: {} } },
          select: alertDealSelect,
        })
      : null;
  // La décision de l'admin clôt les signalements : sans cela, le prochain masquerait à nouveau l'offre
  const [{ count }] = await prisma.$transaction([
    prisma.deal.updateMany({ where: { id }, data }),
    prisma.report.deleteMany({ where: { dealId: id } }),
  ]);

  if (count === 0) {
    return NextResponse.json({ error: "Bon plan introuvable." }, { status: 404 });
  }
  if (newDeal) after(() => notifyMatchingAlerts([{ ...newDeal, ...data }], prisma));
  return NextResponse.json({ id, status });
}
