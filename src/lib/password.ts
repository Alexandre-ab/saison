import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/** Empreinte factice : comparée quand l'e-mail est inconnu, pour que la réponse prenne le même temps. */
export const DUMMY_PASSWORD_HASH =
  "90ea4203655caceafeaa42712bc2fb51:2630911f42145fd2f1f57f664daf395a24e643ec13a5cad54e12903d85df10fc6bb7e80be210b8ee54f32de1071a44070f2621062d30649731af2a2f96074cd3";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;

  const expected = Buffer.from(keyHex, "hex");
  if (expected.length !== KEY_LENGTH) return false;

  const actual = scryptSync(password, salt, KEY_LENGTH);
  return timingSafeEqual(expected, actual);
}
