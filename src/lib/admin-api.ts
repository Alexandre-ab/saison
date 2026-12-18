import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth-helpers";

/** Retourne une réponse d'erreur 401/403, ou null si l'utilisateur est admin. */
export async function adminGuard(): Promise<NextResponse | null> {
  if (await getAdminUser()) return null;
  return (await getCurrentUser())
    ? NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 })
    : NextResponse.json({ error: "Non autorisé." }, { status: 401 });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
