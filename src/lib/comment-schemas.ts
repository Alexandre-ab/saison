import { z } from "zod";

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, "Ton commentaire doit contenir au moins 2 caractères.")
    .max(600, "Ton commentaire ne doit pas dépasser 600 caractères."),
});

export const COMMENTS_PAGE_SIZE = 50;

/** Curseur de pagination : identifiant du dernier commentaire affiché. */
export const commentCursorSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export interface CommentItem {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string };
}

export interface CommentsPage {
  comments: CommentItem[];
  nextCursor: string | null;
}
