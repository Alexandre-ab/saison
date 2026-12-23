import { NextResponse } from "next/server";
import { adminGuard, hasIngestBearer, invalidResponse, readJson } from "@/lib/admin-api";
import { feedSourcePatchSchema, feedSourceSyncSchema } from "@/lib/feed-source-schemas";
import { getPrisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "Source de flux introuvable." }, { status: 404 });

/**
 * Admin (session) : `active` / `minDiscount`.
 * Script (Bearer INGEST_SECRET) : uniquement `lastSyncedAt` + `lastSummary` après une synchro.
 */
export async function PATCH(request: Request, context: RouteContext) {
  let data: { active?: boolean; minDiscount?: number } | { lastSyncedAt: Date; lastSummary: string };

  // Le corps n'est lu qu'une fois l'appelant authentifié
  if (await hasIngestBearer(request)) {
    const parsed = feedSourceSyncSchema.safeParse(await readJson(request));
    if (!parsed.success) return invalidResponse(parsed.error.issues);
    data = parsed.data;
  } else {
    const denied = await adminGuard();
    if (denied) return denied;
    const parsed = feedSourcePatchSchema.safeParse(await readJson(request));
    if (!parsed.success) return invalidResponse(parsed.error.issues);
    data = parsed.data;
  }

  const { id } = await context.params;
  const prisma = await getPrisma();
  const { count } = await prisma.feedSource.updateMany({ where: { id }, data });
  if (count === 0) return notFound();

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const denied = await adminGuard();
  if (denied) return denied;

  const { id } = await context.params;
  const prisma = await getPrisma();
  const { count } = await prisma.feedSource.deleteMany({ where: { id } });
  if (count === 0) return notFound();

  return NextResponse.json({ ok: true });
}
