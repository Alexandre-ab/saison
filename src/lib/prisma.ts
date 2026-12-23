import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";
import { cache } from "react";
import { getCloudflareEnv } from "@/lib/cloudflare";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function getLocalPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}

/** Un seul client par rendu de page. Hors rendu React (routes API, tests), `cache` n'a pas d'effet. */
export const getPrisma = cache(async (): Promise<PrismaClient> => {
  const env = await getCloudflareEnv();
  if (env?.DB) {
    return new PrismaClient({ adapter: new PrismaD1(env.DB) });
  }
  return getLocalPrisma();
});
