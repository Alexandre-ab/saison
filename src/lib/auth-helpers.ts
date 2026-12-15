import { redirect } from "next/navigation";
import { auth } from "@/auth";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email) return null;

  return {
    id: user.id,
    name: user.name ?? user.email.split("@")[0] ?? "Membre",
    email: user.email,
  };
}

export async function requireUserForPage(callbackUrl = "/"): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  return user;
}
