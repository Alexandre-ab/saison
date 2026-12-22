import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "@prisma/client";

/** Tests uniquement : base SQLite temporaire créée depuis `migrations/`, jamais `prisma/dev.db`. */
export function createTestDb(): { prisma: PrismaClient; cleanup: () => Promise<void> } {
  const dir = mkdtempSync(path.join(tmpdir(), "saison-test-"));
  const dbPath = path.join(dir, "test.db");
  const migrationsDir = path.resolve(import.meta.dirname, "../../migrations");
  const db = new DatabaseSync(dbPath);
  for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort()) {
    db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
  }
  db.close();

  const prisma = new PrismaClient({ datasourceUrl: `file:${dbPath}` });
  return {
    prisma,
    cleanup: async () => {
      await prisma.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
