import { NextResponse } from "next/server";
import { adminGuard, hasIngestBearer } from "@/lib/admin-api";
import { getNewsletterSecret, sendDailyNewsletter } from "@/lib/newsletter";
import { getPrisma } from "@/lib/prisma";
import { getSiteBaseUrl } from "@/lib/seo";

/** Envoie la newsletter par lots (voir `sendDailyNewsletter`), appelé chaque jour par la GitHub Action. */
export async function POST(request: Request) {
  if (!(await hasIngestBearer(request))) {
    const denied = await adminGuard();
    if (denied) return denied;
  }

  try {
    const [prisma, baseUrl, secret] = await Promise.all([
      getPrisma(),
      getSiteBaseUrl(),
      getNewsletterSecret(),
    ]);
    return NextResponse.json(await sendDailyNewsletter(prisma, baseUrl, secret));
  } catch (err) {
    console.error(`[newsletter] Envoi interrompu (${err instanceof Error ? err.name : "erreur inconnue"})`);
    return NextResponse.json({ error: "Impossible d'envoyer la newsletter." }, { status: 500 });
  }
}
