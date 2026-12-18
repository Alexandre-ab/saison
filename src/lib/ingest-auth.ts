import { timingSafeEqual } from "node:crypto";

/** Compare un en-tête `Authorization: Bearer <secret>` en temps constant (serveur uniquement). */
export function verifyIngestBearerToken(
  headerValue: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  if (!headerValue || !expectedSecret || expectedSecret.length < 16) return false;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  if (!match?.[1]) return false;

  const given = Buffer.from(match[1]);
  const expected = Buffer.from(expectedSecret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
