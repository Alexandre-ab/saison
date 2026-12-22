import { NextResponse } from "next/server";
import { invalidResponse, readJson } from "@/lib/admin-api";
import { patchAlertSchema } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

/** Membre connecté et sous la limite de fréquence, sinon la réponse d'erreur. */
async function authorize(request: Request): Promise<{ userId: string } | NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Connecte-toi pour gérer tes alertes." }, { status: 401 });
  }
  const limited = await enforceRateLimit("RL_WRITE", getClientRateLimitKey(request, "alert", user.id));
  return limited ?? { userId: user.id };
}

/** `count` vaut 0 si l'alerte n'existe pas ou appartient à un autre membre. */
function toResponse({ count }: { count: number }) {
  return count === 0
    ? NextResponse.json({ error: "Alerte introuvable." }, { status: 404 })
    : NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, context: RouteContext) {
  const access = await authorize(request);
  if (access instanceof NextResponse) return access;

  const parsed = patchAlertSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const { id } = await context.params;
  try {
    const prisma = await getPrisma();
    return toResponse(
      await prisma.alert.updateMany({ where: { id, userId: access.userId }, data: parsed.data })
    );
  } catch {
    return NextResponse.json({ error: "Impossible de modifier l'alerte." }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const access = await authorize(request);
  if (access instanceof NextResponse) return access;

  const { id } = await context.params;
  try {
    const prisma = await getPrisma();
    return toResponse(await prisma.alert.deleteMany({ where: { id, userId: access.userId } }));
  } catch {
    return NextResponse.json({ error: "Impossible de supprimer l'alerte." }, { status: 500 });
  }
}
