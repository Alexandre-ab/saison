import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Mot de passe oublié — Saison",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className="py-6 sm:py-12">
      <ForgotPasswordForm />
    </div>
  );
}
