import { Prisma, type PrismaClient } from "@prisma/client";
import {
  COMMENTS_PAGE_SIZE,
  REPLIES_MAX,
  type CommentItem,
  type CommentReply,
} from "@/lib/comment-schemas";
import { getReputation, getUsersReputationMap, type Reputation } from "@/lib/reputation";

const commentSelect = {
  id: true,
  body: true,
  createdAt: true,
  parentId: true,
  user: { select: { id: true, name: true } },
} satisfies Prisma.CommentSelect;

type CommentRow = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;
type CommentThreadRow = CommentRow & { replies: CommentRow[] };
type ReputationMap = Map<string, Reputation>;

function toCommentReply({ user, createdAt, ...comment }: CommentRow, reputations: ReputationMap): CommentReply {
  const { level, label } = reputations.get(user.id) ?? getReputation(0);
  return {
    ...comment,
    createdAt: createdAt.toISOString(),
    author: { ...user, reputationLevel: level, reputationLabel: label },
  };
}

export function toCommentItem({ replies, ...comment }: CommentThreadRow, reputations: ReputationMap): CommentItem {
  return {
    ...toCommentReply(comment, reputations),
    replies: replies.map((reply) => toCommentReply(reply, reputations)),
  };
}

/** Commentaires principaux, du plus récent au plus ancien, avec leurs réponses dans l'ordre d'écriture. */
export async function findCommentThreads(prisma: PrismaClient, dealId: string, cursor?: string) {
  const rows = await prisma.comment.findMany({
    where: { dealId, parentId: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: COMMENTS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      ...commentSelect,
      replies: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: REPLIES_MAX,
        select: commentSelect,
      },
    },
  });
  const threads = rows.slice(0, COMMENTS_PAGE_SIZE);
  return {
    threads,
    authorIds: threads.flatMap(({ user, replies }) => [user.id, ...replies.map((reply) => reply.user.id)]),
    nextCursor: rows.length > COMMENTS_PAGE_SIZE ? threads.at(-1)!.id : null,
  };
}

export type CreateCommentResult =
  | { ok: true; comment: CommentItem }
  | { ok: false; status: 400 | 404; error: string };

const PARENT_NOT_FOUND = { ok: false, status: 404, error: "Ce commentaire n'existe plus." } as const;

/** Enregistre un commentaire, ou une réponse à un commentaire principal de la même offre. */
export async function createComment(
  prisma: PrismaClient,
  { dealId, userId, body, parentId }: { dealId: string; userId: string; body: string; parentId?: string }
): Promise<CreateCommentResult> {
  if (parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parentId },
      select: { id: true, dealId: true, parentId: true },
    });
    if (!parent || parent.dealId !== dealId) return PARENT_NOT_FOUND;
    if (parent.parentId !== null) {
      return { ok: false, status: 400, error: "Tu ne peux répondre qu'à un commentaire principal." };
    }
  }

  let created: CommentRow;
  try {
    [created] = await prisma.$transaction([
      prisma.comment.create({ data: { body, dealId, userId, parentId }, select: commentSelect }),
      prisma.deal.update({
        where: { id: dealId },
        data: { commentsCount: { increment: 1 } },
        select: { id: true },
      }),
    ]);
  } catch (error) {
    // Commentaire principal supprimé entre la lecture et l'écriture (clé étrangère)
    if (parentId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return PARENT_NOT_FOUND;
    }
    throw error;
  }

  const reputations = await getUsersReputationMap(prisma, [userId]);
  return { ok: true, comment: toCommentItem({ ...created, replies: [] }, reputations) };
}

/** Recompte les commentaires et réponses de l'offre, en une seule requête. */
export function recountDealComments(prisma: PrismaClient, dealId: string) {
  return prisma.$executeRaw`
    UPDATE "Deal"
    SET "commentsCount" = (SELECT COUNT(*) FROM "Comment" WHERE "dealId" = ${dealId})
    WHERE "id" = ${dealId}`;
}

/** Supprime le commentaire d'un membre et ses réponses (en cascade). */
export async function deleteComment(
  prisma: PrismaClient,
  { commentId, userId }: { commentId: string; userId: string }
): Promise<"deleted" | "forbidden" | "not_found"> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { userId: true, dealId: true },
  });
  if (!comment) return "not_found";
  if (comment.userId !== userId) return "forbidden";

  // Recompte plutôt que soustraire : D1 et SQLite ne comptent pas les réponses supprimées de la même façon
  const [{ count }] = await prisma.$transaction([
    prisma.comment.deleteMany({ where: { id: commentId, userId } }),
    recountDealComments(prisma, comment.dealId),
  ]);
  return count > 0 ? "deleted" : "not_found";
}
