import { NextResponse } from "next/server";
import {
  buildAffiliateUrl,
  findMatchingProgram,
  isLikelyBot,
  parseClickSource,
} from "@/lib/affiliate";
import { getCloudflareEnv } from "@/lib/cloudflare";
import { getSafeExternalUrl } from "@/lib/deals";
import { getPrisma } from "@/lib/prisma";
import { checkRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const prisma = await getPrisma();

  const deal = await prisma.deal.findUnique({
    where: { id, status: "published" },
    select: { id: true, shopUrl: true },
  });

  if (!deal) {
    return NextResponse.json({ error: "Bon plan introuvable." }, { status: 404 });
  }

  const safeShopUrl = getSafeExternalUrl(deal.shopUrl);
  if (!safeShopUrl) {
    return NextResponse.json({ error: "Lien marchand invalide." }, { status: 400 });
  }

  const hostname = new URL(safeShopUrl).hostname;
  const activePrograms = await prisma.merchantProgram.findMany({
    where: { active: true },
    select: {
      id: true,
      domain: true,
      network: true,
      merchantId: true,
      publisherId: true,
      templateUrl: true,
      active: true,
    },
  });

  const matchedProgram = findMatchingProgram(hostname, activePrograms);
  const cfEnv = await getCloudflareEnv();

  const destination = buildAffiliateUrl({
    shopUrl: safeShopUrl,
    dealId: deal.id,
    program: matchedProgram,
    defaultAwinPublisherId:
      cfEnv?.AWIN_PUBLISHER_ID ?? process.env.AWIN_PUBLISHER_ID,
    fallbackSkimlinksId:
      cfEnv?.SKIMLINKS_PUBLISHER_ID ?? process.env.SKIMLINKS_PUBLISHER_ID,
  });

  if (!destination) {
    return NextResponse.json({ error: "Lien marchand invalide." }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent");
  const reqUrl = new URL(request.url);
  const source = parseClickSource(reqUrl.searchParams.get("src"));

  // Au-delà de la limite, le visiteur est redirigé sans que son clic soit compté
  if (!isLikelyBot(userAgent) && (await checkRateLimit("RL_WRITE", getClientRateLimitKey(request, "go")))) {
    try {
      await prisma.outboundClick.create({
        data: {
          dealId: deal.id,
          merchantProgramId: matchedProgram?.id ?? null,
          source,
        },
      });
    } catch {
      // Ne bloque jamais la redirection marchande si le comptage échoue
    }
  }

  return NextResponse.redirect(destination, {
    status: 302,
    headers: {
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
