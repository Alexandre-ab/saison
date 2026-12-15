import { describe, expect, it } from "vitest";
import { computeNextVote, voteSchema } from "./vote-schemas";

describe("voteSchema", () => {
  it("accepte uniquement +1 ou -1", () => {
    expect(voteSchema.safeParse({ value: 1 }).success).toBe(true);
    expect(voteSchema.safeParse({ value: -1 }).success).toBe(true);
    expect(voteSchema.safeParse({ value: 0 }).success).toBe(false);
    expect(voteSchema.safeParse({ value: 2 }).success).toBe(false);
  });
});

describe("computeNextVote", () => {
  it("ajoute, retire ou inverse le vote avec le bon delta", () => {
    expect(computeNextVote(null, 1)).toEqual({ nextValue: 1, delta: 1 });
    expect(computeNextVote(null, -1)).toEqual({ nextValue: -1, delta: -1 });
    expect(computeNextVote(1, 1)).toEqual({ nextValue: null, delta: -1 });
    expect(computeNextVote(-1, -1)).toEqual({ nextValue: null, delta: 1 });
    expect(computeNextVote(1, -1)).toEqual({ nextValue: -1, delta: -2 });
    expect(computeNextVote(-1, 1)).toEqual({ nextValue: 1, delta: 2 });
  });
});
