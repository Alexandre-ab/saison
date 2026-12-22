import { z } from "zod";
import type { ReputationLevel } from "@/lib/reputation";

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, "Ton commentaire doit contenir au moins 2 caractères.")
    .max(600, "Ton commentaire ne doit pas dépasser 600 caractères."),
  /** Commentaire principal auquel on répond. */
  parentId: z
    .string("Commentaire d'origine invalide.")
    .trim()
    .min(1, "Commentaire d'origine invalide.")
    .max(64, "Commentaire d'origine invalide.")
    .optional(),
});

export const COMMENTS_PAGE_SIZE = 50;
/** Réponses affichées au plus par commentaire, les plus anciennes d'abord. */
export const REPLIES_MAX = 50;

/** Curseur de pagination : identifiant du dernier commentaire affiché. */
export const commentCursorSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export interface CommentAuthor {
  id: string;
  name: string;
  reputationLevel: ReputationLevel;
  reputationLabel: string;
}

export interface CommentReply {
  id: string;
  body: string;
  createdAt: string;
  parentId: string | null;
  author: CommentAuthor;
}

export interface CommentItem extends CommentReply {
  replies: CommentReply[];
}

export interface CommentsPage {
  comments: CommentItem[];
  nextCursor: string | null;
}
