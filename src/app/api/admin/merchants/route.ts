import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { adminGuard, readJson } from "@/lib/admin-api";
import { merchantProgramSchema } from "@/lib/admin-schemas";
import { getPrisma } from "@/lib/prisma";

export async function GET() {
  const denied = await adminGuard();
  if (denied) return denied;

  const prisma = await getPrisma();
  const merchants = await prisma.merchantProgram.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ merchants });
}

export async function POST(request: Request) {
  const denied = await adminGuard();
  if (denied) return denied;

  const parsed = merchantProgramSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const prisma = await getPrisma();
  const existing = await prisma.merchantProgram.findUnique({
    where: { domain: parsed.data.domain },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "Ce domaine a déjà un programme." }, { status: 409 });
  }

  try {
    const merchant = await prisma.merchantProgram.create({ data: parsed.data });
    return NextResponse.json({ merchant }, { status: 201 });
  } catch (error) {
    // Course possible entre la vérification et l'insertion
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Ce domaine a déjà un programme." }, { status: 409 });
    }
    throw error;
  }
}
