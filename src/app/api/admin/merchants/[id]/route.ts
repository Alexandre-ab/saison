import { NextResponse } from "next/server";
import { adminGuard, readJson } from "@/lib/admin-api";
import { merchantPatchSchema } from "@/lib/admin-schemas";
import { getPrisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const notFound = () =>
  NextResponse.json({ error: "Programme marchand introuvable." }, { status: 404 });

export async function PATCH(request: Request, context: RouteContext) {
  const denied = await adminGuard();
  if (denied) return denied;

  const parsed = merchantPatchSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const prisma = await getPrisma();
  const { count } = await prisma.merchantProgram.updateMany({
    where: { id },
    data: { active: parsed.data.active },
  });
  if (count === 0) return notFound();

  return NextResponse.json({ ok: true, active: parsed.data.active });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const denied = await adminGuard();
  if (denied) return denied;

  const { id } = await context.params;
  const prisma = await getPrisma();
  const { count } = await prisma.merchantProgram.deleteMany({ where: { id } });
  if (count === 0) return notFound();

  return NextResponse.json({ ok: true });
}
