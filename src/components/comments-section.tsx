"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { MessageCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CommentItem, CommentsPage } from "@/lib/comment-schemas";
import { formatShortDate } from "@/lib/deals";
import { cn } from "@/lib/utils";

interface CommentsSectionProps {
  dealId: string;
  initialComments: CommentItem[];
  initialNextCursor: string | null;
  initialTotalCount: number;
  currentUserId: string | null;
}

export function CommentsSection({
  dealId,
  initialComments,
  initialNextCursor,
  initialTotalCount,
  currentUserId,
}: CommentsSectionProps) {
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [hasMore, setHasMore] = useState(initialNextCursor !== null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loadMoreStatus, setLoadMoreStatus] = useState("");
  const loadingMoreRef = useRef(false);

  async function handleLoadMore() {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    setLoadMoreStatus("");

    try {
      // Dernier commentaire affiché plutôt que `nextCursor` : celui-ci a pu être supprimé ici même
      const lastId = comments.at(-1)?.id;
      const query = lastId ? `?cursor=${encodeURIComponent(lastId)}` : "";
      const res = await fetch(`/api/deals/${dealId}/comments${query}`);
      const data = (await res.json()) as Partial<CommentsPage> & { error?: string };
      if (!res.ok || !data.comments) {
        setLoadMoreError(data.error ?? "Impossible de charger la suite.");
        return;
      }

      const next = data.comments;
      setComments((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...next.filter((item) => !seen.has(item.id))];
      });
      setHasMore(Boolean(data.nextCursor));
      setLoadMoreStatus(
        data.nextCursor
          ? "Commentaires suivants affichés."
          : "Tous les commentaires sont affichés."
      );
    } catch {
      setLoadMoreError("Impossible de charger la suite. Vérifie ta connexion.");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/deals/${dealId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });

      const data = (await res.json()) as { comment?: CommentItem; error?: string };
      if (!res.ok || !data.comment) {
        setError(data.error ?? "Impossible d'ajouter le commentaire.");
        return;
      }

      setComments((prev) => [data.comment!, ...prev]);
      setTotalCount((count) => count + 1);
      setBody("");
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId: string) {
    if (deletingId) return;
    setDeletingId(commentId);
    setError(null);

    try {
      const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Impossible de supprimer ce commentaire.");
        return;
      }
      setComments((prev) => prev.filter((item) => item.id !== commentId));
      setTotalCount((count) => Math.max(0, count - 1));
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      aria-label="Commentaires"
      className="space-y-5 rounded-3xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <MessageCircle
            className="h-4 w-4 text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Commentaires
        </h2>
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted">
          {totalCount}
          <span className="sr-only"> au total</span>
        </span>
      </div>

      {currentUserId ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="comment-body" className="sr-only">
            Ton commentaire
          </label>
          <textarea
            id="comment-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            minLength={2}
            maxLength={600}
            required
            placeholder="Partage un avis taille, qualité ou disponibilité…"
            className="w-full resize-none rounded-2xl border border-input-border bg-background px-4 py-3 text-base text-foreground placeholder:text-muted transition-[border-color,box-shadow] duration-150 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted">{body.length} / 600</span>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || body.trim().length < 2}
              className="min-w-[108px]"
            >
              {submitting ? "Publication…" : "Commenter"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-xs text-muted">
          <span>Connecte-toi pour poser une question ou donner ton avis taille.</span>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`/deals/${dealId}`)}`}
            className="font-semibold text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
          >
            Se connecter
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-hot">
          {error}
        </p>
      )}

      {comments.length === 0 && !hasMore ? (
        <p className="py-4 text-center text-sm text-muted">
          Aucun commentaire pour l&apos;instant — sois le premier à donner ton avis.
        </p>
      ) : (
        <ul className="divide-y divide-border/70">
          {comments.map((comment) => {
            const isOwner = currentUserId === comment.author.id;
            const initial = comment.author.name.charAt(0).toUpperCase();

            return (
              <li key={comment.id} className="py-4 first:pt-2 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground">
                      {initial}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {comment.author.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        {formatShortDate(new Date(comment.createdAt))}
                      </p>
                    </div>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      disabled={deletingId === comment.id}
                      onClick={() => handleDelete(comment.id)}
                      aria-label="Supprimer mon commentaire"
                      title="Supprimer"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-hot focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 disabled:opacity-50 cursor-pointer sm:h-8 sm:w-8"
                    >
                      <Trash2
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                <p className="mt-2.5 break-words whitespace-pre-line pl-9 text-sm leading-relaxed text-foreground/90">
                  {comment.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {initialNextCursor !== null && (
        <div className="flex flex-col items-center gap-3">
          <p
            aria-live="polite"
            className={cn("text-center text-xs", loadMoreError ? "text-hot" : "text-muted")}
          >
            {loadMoreError ?? loadMoreStatus}
          </p>
          {hasMore && (
            // aria-disabled plutôt que disabled : le focus clavier reste sur le bouton
            <Button
              type="button"
              variant="outline"
              onClick={handleLoadMore}
              aria-disabled={loadingMore}
              aria-busy={loadingMore}
              className="min-h-11 aria-disabled:opacity-50 motion-reduce:transform-none"
            >
              {loadingMore ? "Chargement…" : loadMoreError ? "Réessayer" : "Voir plus de commentaires"}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
