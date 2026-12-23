import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Connecte-toi pour sauvegarder un deal." },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "favorite", user.id));
  if (limited) return limited;

  const { id: dealId } = await context.params;
  const prisma = await getPrisma();

  const deal = await prisma.deal.findUnique({
    where: { id: dealId, status: "published" },
    select: { id: true },
  });
  if (!deal) {
    return NextResponse.json({ error: "Deal introuvable." }, { status: 404 });
  }

  const deleted = await prisma.favorite.deleteMany({
    where: { userId: user.id, dealId },
  });

  if (deleted.count > 0) {
    return NextResponse.json({ favorited: false });
  }

  try {
    await prisma.favorite.create({
      data: { userId: user.id, dealId },
    });
    return NextResponse.json({ favorited: true });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json({ favorited: true });
    }
    return NextResponse.json(
      { error: "Impossible de mettre à jour tes favoris." },
      { status: 500 }
    );
  }
}
