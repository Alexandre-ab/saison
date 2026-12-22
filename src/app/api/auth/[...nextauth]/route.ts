import { NextResponse, type NextRequest } from "next/server";
import { handlers } from "@/auth";
import { RATE_LIMITED_CODE } from "@/lib/auth-schemas";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/rate-limit";

export const { GET } = handlers;

/** Limite les connexions par IP ; la limite par e-mail est dans `authorize` (src/auth.ts). */
export async function POST(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/auth/callback/")) {
    const limited = await enforceRateLimit("RL_AUTH", getClientRateLimitKey(request, "login"));
    if (limited) {
      // `signIn()` côté client lit l'erreur dans `url`, y compris sur une réponse 429
      const url = new URL("/login", request.nextUrl.origin);
      url.searchParams.set("error", "CredentialsSignin");
      url.searchParams.set("code", RATE_LIMITED_CODE);
      return NextResponse.json({ url }, { status: limited.status, headers: limited.headers });
    }
  }
  return handlers.POST(request);
}
