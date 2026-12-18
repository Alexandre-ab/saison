import { getCloudflareContext } from "@opennextjs/cloudflare";

export async function getCloudflareEnv(): Promise<CloudflareEnv | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env ?? null;
  } catch {
    // Hors runtime Cloudflare (ex. next dev local ou tests Vitest)
    return null;
  }
}
