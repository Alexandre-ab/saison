import { NextResponse } from "next/server";
import { adminGuard, readJson } from "@/lib/admin-api";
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
  const prisma = await getPrisma();
  // La décision de l'admin clôt les signalements : sans cela, le prochain masquerait à nouveau l'offre
  const [{ count }] = await prisma.$transaction([
    prisma.deal.updateMany({ where: { id }, data: { status: parsed.data.status } }),
    prisma.report.deleteMany({ where: { dealId: id } }),
  ]);

  if (count === 0) {
    return NextResponse.json({ error: "Bon plan introuvable." }, { status: 404 });
  }
  return NextResponse.json({ id, status: parsed.data.status });
}
