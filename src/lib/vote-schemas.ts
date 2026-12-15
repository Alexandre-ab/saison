import { z } from "zod";

export const voteSchema = z.object({
  value: z.union([z.literal(1), z.literal(-1)]),
});

export type VoteValue = 1 | -1;

export function computeNextVote(
  current: VoteValue | null,
  clicked: VoteValue
): { nextValue: VoteValue | null; delta: number } {
  if (current === clicked) {
    return { nextValue: null, delta: -clicked };
  }
  if (current === null) {
    return { nextValue: clicked, delta: clicked };
  }
  return { nextValue: clicked, delta: clicked - current };
}
