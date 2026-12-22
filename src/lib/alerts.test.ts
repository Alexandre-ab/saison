import { describe, expect, it } from "vitest";
import {
  ALERT_COOLDOWN_MS,
  buildAlertHref,
  createAlertSchema,
  describeAlert,
  groupMatchedAlertsByUser,
  matchesAlert,
  patchAlertSchema,
  type AlertDeal,
  type AlertWithUser,
} from "./alerts";

const NOW = new Date("2026-12-23T10:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);

const deal = (data: Partial<AlertDeal> = {}): AlertDeal => ({
  id: "deal",
  title: "New Balance 990v6 Écru",
  brand: "New Balance",
  category: "sneakers",
  sizes: '["41","42"]',
  originalPriceCents: 22000,
  promoPriceCents: 15000,
  lowestPrice30dCents: null,
  expiresAt: null,
  status: "published",
  ...data,
});

const alert = (data: Partial<AlertWithUser> = {}): AlertWithUser => ({
  id: "alert",
  userId: "camille",
  keywords: null,
  category: null,
  brand: null,
  size: null,
  maxPriceCents: null,
  active: true,
  lastNotifiedAt: null,
  user: { name: "Camille", email: "camille@example.com", emailVerifiedAt: NOW },
  ...data,
});

describe("matchesAlert", () => {
  it.each<[string, Partial<AlertWithUser>, boolean]>([
    ["mots dans le désordre, sans accent ni casse", { keywords: "ECRU  990V6 balance" }, true],
    ["mot-clé trouvé dans la catégorie", { keywords: "990v6 Sneakers" }, true],
    ["un mot absent", { keywords: "990v6 noir" }, false],
    ["bonne catégorie", { category: "sneakers" }, true],
    ["autre catégorie", { category: "luxe" }, false],
    ["marque accentuée", { brand: "néw BALANCE" }, true],
    ["marque partielle", { brand: "New" }, false],
    ["taille disponible", { size: "42" }, true],
    ["taille absente", { size: "43" }, false],
    ["taille partielle", { size: "4" }, false],
    ["prix égal au maximum", { maxPriceCents: 15000 }, true],
    ["prix au-dessus du maximum", { maxPriceCents: 14999 }, false],
    ["un critère faux sur deux", { brand: "New Balance", size: "46" }, false],
    ["alerte en pause", { keywords: "990v6", active: false }, false],
  ])("%s", (_label, criteria, expected) => {
    expect(matchesAlert(deal(), alert(criteria))).toBe(expected);
  });
});

describe("groupMatchedAlertsByUser", () => {
  it("regroupe les offres par membre, sans doublon", () => {
    const deals = [deal(), deal({ id: "nike", title: "Air Max", brand: "Nike" })];
    const digests = groupMatchedAlertsByUser(
      deals,
      [
        alert({ id: "a", brand: "New Balance" }),
        alert({ id: "b", category: "sneakers" }),
        alert({ id: "c", keywords: "introuvable" }),
        alert({ id: "d", userId: "alex", brand: "Nike" }),
      ],
      NOW
    );
    const summary = [...digests].map(([userId, digest]) => [
      userId,
      digest.deals.map(({ id }) => id),
      digest.alerts.map(({ id }) => id),
    ]);
    expect(summary).toEqual([
      ["camille", ["deal", "nike"], ["a", "b"]],
      ["alex", ["nike"], ["d"]],
    ]);
  });

  it("limite à un e-mail par heure et par membre, toutes alertes confondues", () => {
    const sentAgo = (ms: number) =>
      groupMatchedAlertsByUser(
        [deal()],
        [alert({ id: "a", category: "sneakers" }), alert({ id: "b", category: "luxe", lastNotifiedAt: ago(ms) })],
        NOW
      ).size;
    expect(sentAgo(ALERT_COOLDOWN_MS - 1)).toBe(0);
    expect(sentAgo(ALERT_COOLDOWN_MS)).toBe(1);
  });

  it("écarte les e-mails non vérifiés et les offres non publiées ou expirées", () => {
    const unverified = alert({ user: { ...alert().user, emailVerifiedAt: null }, category: "sneakers" });
    expect(groupMatchedAlertsByUser([deal()], [unverified], NOW).size).toBe(0);

    const closed = [deal({ status: "pending" }), deal({ expiresAt: ago(1) })];
    expect(groupMatchedAlertsByUser(closed, [alert({ category: "sneakers" })], NOW).size).toBe(0);
  });
});

describe("schémas", () => {
  const errorOf = (input: unknown) => createAlertSchema.safeParse(input).error?.issues[0]?.message;

  it("nettoie les critères et convertit le prix en centimes", () => {
    expect(
      createAlertSchema.parse({ keywords: "  New   Balance ", category: "sneakers", brand: "", size: "42", maxPrice: "149,90" })
    ).toEqual({ keywords: "New Balance", category: "sneakers", brand: null, size: "42", maxPriceCents: 14990 });
    expect(createAlertSchema.parse({ maxPrice: 50 }).maxPriceCents).toBe(5000);
  });

  it("exige au moins un critère", () => {
    for (const input of [{}, { keywords: "  ", category: "", brand: null, size: "", maxPrice: "" }]) {
      expect(errorOf(input)).toBe("Indique au moins un critère.");
    }
  });

  it("refuse les critères invalides", () => {
    expect(errorOf(null)).toBe("Requête invalide.");
    expect(errorOf({ keywords: "a".repeat(81) })).toContain("80 caractères");
    expect(errorOf({ brand: "a".repeat(61) })).toContain("60 caractères");
    expect(errorOf({ category: "bricolage" })).toBe("Catégorie inconnue.");
    expect(errorOf({ size: "99" })).toBe("Taille inconnue.");
    expect(errorOf({ category: "sneakers", size: "M" })).toContain("cette catégorie");
    for (const maxPrice of [0, -5, "abc", 100_001, [10]]) {
      expect(createAlertSchema.safeParse({ maxPrice }).success).toBe(false);
    }
  });

  it("n'autorise que la mise en pause ou l'activation", () => {
    expect(patchAlertSchema.parse({ active: false })).toEqual({ active: false });
    for (const input of [null, {}, { active: "oui" }, { active: true, userId: "alex" }]) {
      expect(patchAlertSchema.safeParse(input).success).toBe(false);
    }
  });
});

describe("affichage", () => {
  it("résume les critères", () => {
    const labels = describeAlert(alert({ keywords: "990v6", category: "sneakers", size: "42", maxPriceCents: 15000 }));
    expect(labels.slice(0, 3)).toEqual(["« 990v6 »", "Sneakers", "Taille 42"]);
    expect(labels[3]).toMatch(/^≤ 150\s€$/);
    expect(describeAlert(alert({ size: "Taille unique" }))).toEqual(["Taille unique"]);
  });

  it("prépare le lien depuis les filtres du fil", () => {
    expect(buildAlertHref({ q: "990 & co", category: "sneakers", maxPrice: 150 })).toBe(
      "/profile/alertes?q=990+%26+co&category=sneakers&maxPrice=150"
    );
    expect(buildAlertHref({})).toBeNull();
    expect(buildAlertHref({ maxPrice: 0 })).toBeNull();
  });
});
