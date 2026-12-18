import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface LegalPageProps {
  title: string;
  subtitle: string;
  updatedAt: string;
  children: React.ReactNode;
}

export function LegalPage({
  title,
  subtitle,
  updatedAt,
  children,
}: LegalPageProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full pr-2 text-xs font-medium text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 sm:min-h-8"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Retour aux bons plans
      </Link>

      <article className="space-y-6 rounded-3xl border border-border bg-surface p-6 sm:p-10">
        <header className="space-y-2 border-b border-border/80 pb-6">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Mis à jour le {updatedAt}
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-muted">{subtitle}</p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-foreground/90 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          {children}
        </div>
      </article>
    </div>
  );
}
