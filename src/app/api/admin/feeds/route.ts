import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { adminGuard, hasIngestBearer, invalidResponse, readJson } from "@/lib/admin-api";
import { feedSourceSchema } from "@/lib/feed-source-schemas";
import { getPrisma } from "@/lib/prisma";

const conflict = () => NextResponse.json({ error: "Cette URL de flux est déjà enregistrée." }, { status: 409 });

/** Liste des sources : session admin, ou Bearer INGEST_SECRET (script / GitHub Action). */
export async function GET(request: Request) {
  if (!(await hasIngestBearer(request))) {
    const denied = await adminGuard();
    if (denied) return denied;
  }

  const prisma = await getPrisma();
  const sources = await prisma.feedSource.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ sources }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const denied = await adminGuard();
  if (denied) return denied;

  const parsed = feedSourceSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidResponse(parsed.error.issues);

  const prisma = await getPrisma();
  const existing = await prisma.feedSource.findUnique({ where: { url: parsed.data.url }, select: { id: true } });
  if (existing) return conflict();

  try {
    const source = await prisma.feedSource.create({ data: parsed.data });
    return NextResponse.json({ source }, { status: 201 });
  } catch (error) {
    // Course possible entre la vérification et l'insertion
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return conflict();
    throw error;
  }
}
