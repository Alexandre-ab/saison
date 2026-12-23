import { redirect } from "next/navigation";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth-helpers";
import { getCloudflareEnv } from "@/lib/cloudflare";

export function parseAdminEmails(raw?: string): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAdminEmail(email: string, rawAdminEmails?: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized !== "" && parseAdminEmails(rawAdminEmails).has(normalized);
}

/** L'adresse doit être vérifiée : s'inscrire avec un e-mail d'admin ne suffit pas. */
export async function isAdminUser(user: AuthenticatedUser): Promise<boolean> {
  if (!user.emailVerifiedAt) return false;
  const env = await getCloudflareEnv();
  return isAdminEmail(user.email, env?.ADMIN_EMAILS ?? process.env.ADMIN_EMAILS);
}

export async function getAdminUser(): Promise<AuthenticatedUser | null> {
  const user = await getCurrentUser();
  return user && (await isAdminUser(user)) ? user : null;
}

export async function requireAdminForPage(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent("/admin")}`);
  }

  if (!(await isAdminUser(user))) {
    redirect("/");
  }
  return user;
}
