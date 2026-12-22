import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";
import { reportSchema, shouldAutoHideDeal } from "@/lib/report-schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connecte-toi pour signaler une offre." },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "report", user.id));
  if (limited) return limited;

  const parsed = reportSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { id: dealId } = await context.params;
  const prisma = await getPrisma();

  try {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId, status: "published" },
      select: { id: true },
    });
    if (!deal) {
      return NextResponse.json({ error: "Offre introuvable." }, { status: 404 });
    }

    await prisma.report.create({
      data: { reason: parsed.data.reason, userId: user.id, dealId },
    });

    const hidden = shouldAutoHideDeal(await prisma.report.count({ where: { dealId } }));
    if (hidden) {
      // Ne remet pas en attente une offre rejetée entre-temps par un admin
      await prisma.deal.updateMany({
        where: { id: dealId, status: "published" },
        data: { status: "pending" },
      });
    }

    return NextResponse.json({ reported: true, hidden }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "Tu as déjà signalé cette offre." }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Impossible d'enregistrer ton signalement." },
      { status: 500 }
    );
  }
}
