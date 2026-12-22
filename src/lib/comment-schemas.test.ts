import { describe, expect, it } from "vitest";
import { commentCursorSchema, commentSchema } from "./comment-schemas";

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

  it("accepte un parentId facultatif et le nettoie", () => {
    expect(commentSchema.parse({ body: "Merci !" }).parentId).toBeUndefined();
    expect(commentSchema.parse({ body: "Merci !", parentId: " cm4_abc " }).parentId).toBe("cm4_abc");
    for (const parentId of ["", "   ", "a".repeat(65), 42, null]) {
      expect(commentSchema.safeParse({ body: "Merci !", parentId }).success, String(parentId)).toBe(false);
    }
  });
});

describe("commentCursorSchema", () => {
  it("n'accepte qu'un identifiant simple de 64 caractères au plus", () => {
    expect(commentCursorSchema.safeParse("cm4_a-B9").success).toBe(true);
    for (const cursor of ["", "a b", "a'b", "é", "abc\n", "a".repeat(65)]) {
      expect(commentCursorSchema.safeParse(cursor).success, JSON.stringify(cursor)).toBe(false);
    }
  });
});
