import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/prisma";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
  sessionVersion: number;
  /** Tableau JSON brut, à lire avec `parseUserSizes`. */
  sizes: string;
}

/**
 * Membre connecté, relu en base (une seule fois par rendu grâce à `cache`). `null` si le compte
 * n'existe plus ou si la session a été révoquée ; une session sans version compte comme la version 1.
 */
export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const sessionUser = (await auth())?.user;
  if (!sessionUser?.id) return null;

  const prisma = await getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerifiedAt: true,
      sessionVersion: true,
      sizes: true,
    },
  });
  return user && user.sessionVersion === (sessionUser.sessionVersion ?? 1) ? user : null;
});

export async function requireUserForPage(callbackUrl = "/"): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  return user;
}
