import { describe, expect, it } from "vitest";
import { commentSchema } from "./comment-schemas";

describe("commentSchema", () => {
  it("valide et nettoie un commentaire normal", () => {
    const res = commentSchema.safeParse({
      body: "  Taille normalement, pris en 42 !  ",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.body).toBe("Taille normalement, pris en 42 !");
    }
  });

  it("rejette un commentaire vide, trop court ou trop long", () => {
    expect(commentSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "a" }).success).toBe(false);
    expect(commentSchema.safeParse({ body: "x".repeat(601) }).success).toBe(false);
  });
});
