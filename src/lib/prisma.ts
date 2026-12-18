import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";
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

export async function getPrisma(): Promise<PrismaClient> {
  const env = await getCloudflareEnv();
  if (env?.DB) {
    return new PrismaClient({ adapter: new PrismaD1(env.DB) });
  }
  return getLocalPrisma();
}
