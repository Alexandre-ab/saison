"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Reply, Trash2 } from "lucide-react";
import { ReputationBadge } from "@/components/reputation-badge";
import { Button } from "@/components/ui/button";
import type { CommentItem, CommentReply } from "@/lib/comment-schemas";
import { formatShortDate } from "@/lib/deals";

/** `text-base` sur mobile : évite le zoom automatique d'iOS. */
export const COMMENT_FIELD_CLASS =
  "w-full resize-none rounded-2xl border border-input-border bg-background px-4 py-3 text-base text-foreground placeholder:text-muted transition-[border-color,box-shadow] duration-150 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm";

interface CommentEntryProps {
  comment: CommentReply;
  deleteLabel: string;
  isOwner: boolean;
  isDeleting: boolean;
  onDelete: (commentId: string) => void;
}

function CommentEntry({ comment, deleteLabel, isOwner, isDeleting, onDelete }: CommentEntryProps) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground"
          >
            {comment.author.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="min-w-0 break-words text-xs font-semibold text-foreground">
                {comment.author.name}
              </p>
              <ReputationBadge level={comment.author.reputationLevel} />
            </div>
            <p className="text-[11px] text-muted">{formatShortDate(new Date(comment.createdAt))}</p>
          </div>
        </div>

        {isOwner && (
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onDelete(comment.id)}
            aria-label={deleteLabel}
            title="Supprimer"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-hot focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 disabled:opacity-50 cursor-pointer sm:h-8 sm:w-8"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="mt-2.5 break-words whitespace-pre-line pl-9 text-sm leading-relaxed text-foreground/90">
        {comment.body}
      </p>
    </>
  );
}

interface CommentThreadProps {
  comment: CommentItem;
  currentUserId: string | null;
  deletingId: string | null;
  onDelete: (commentId: string) => void;
  /** Renvoie le message d'erreur, ou `null` si la réponse est publiée. */
  onReply: (body: string) => Promise<string | null>;
}

/** Commentaire principal, ses réponses (un seul niveau) et le formulaire de réponse. */
export function CommentThread({ comment, currentUserId, deletingId, onDelete, onReply }: CommentThreadProps) {
  const [isReplying, setIsReplying] = useState(false);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const formId = `reply-${comment.id}`;

  function closeForm() {
    setIsReplying(false);
    setError(null);
    replyButtonRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Pendant une saisie assistée (IME), Échap annule la composition, pas la réponse
    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    closeForm();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim().length < 2 || submitting) return;

    setSubmitting(true);
    setError(null);
    setStatus("");
    const message = await onReply(body);
    setSubmitting(false);
    if (message) {
      setError(message);
      return;
    }
    setBody("");
    setStatus("Réponse publiée.");
    closeForm();
  }

  return (
    <li className="py-4 first:pt-2 last:pb-0">
      <CommentEntry
        comment={comment}
        deleteLabel={
          comment.replies.length > 0
            ? "Supprimer mon commentaire et ses réponses"
            : "Supprimer mon commentaire"
        }
        isOwner={currentUserId === comment.author.id}
        isDeleting={deletingId === comment.id}
        onDelete={onDelete}
      />

      {currentUserId && (
        <div className="mt-1 pl-6">
          <button
            ref={replyButtonRef}
            type="button"
            onClick={() => (isReplying ? closeForm() : setIsReplying(true))}
            aria-expanded={isReplying}
            aria-controls={isReplying ? formId : undefined}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 cursor-pointer sm:min-h-8"
          >
            <Reply className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Répondre
            <span className="sr-only"> à {comment.author.name}</span>
          </button>
          <p aria-live="polite" className="sr-only">
            {status}
          </p>
        </div>
      )}

      {isReplying && (
        <form
          id={formId}
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
          className="animate-panel-in mt-2 space-y-3 sm:pl-9"
        >
          <label htmlFor={`${formId}-body`} className="sr-only">
            Ta réponse à {comment.author.name}
          </label>
          <textarea
            id={`${formId}-body`}
            autoFocus
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={2}
            minLength={2}
            maxLength={600}
            required
            placeholder={`Réponds à ${comment.author.name}…`}
            className={COMMENT_FIELD_CLASS}
          />
          {error && (
            <p role="alert" className="text-xs font-medium text-hot">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-muted">{body.length} / 600</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={closeForm} className="h-11 sm:h-8">
                Annuler
              </Button>
              <Button type="submit" size="sm" disabled={submitting || body.trim().length < 2} className="h-11 sm:h-8">
                {submitting ? "Publication…" : "Publier"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {comment.replies.length > 0 && (
        <ul
          aria-label={`Réponses à ${comment.author.name}`}
          className="mt-3 ml-3 space-y-4 border-l border-border pl-3 sm:ml-9 sm:pl-4"
        >
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              <CommentEntry
                comment={reply}
                deleteLabel="Supprimer ma réponse"
                isOwner={currentUserId === reply.author.id}
                isDeleting={deletingId === reply.id}
                onDelete={onDelete}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
