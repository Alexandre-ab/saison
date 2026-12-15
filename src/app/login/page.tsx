import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth-helpers";
import { getSafeCallbackUrl } from "@/lib/auth-schemas";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);
  const user = await getCurrentUser();

  if (user) {
    redirect(callbackUrl);
  }

  return (
    <div className="py-6 sm:py-12">
      <AuthForm mode="login" callbackUrl={callbackUrl} />
    </div>
  );
}
