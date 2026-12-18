import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB?: D1Database;
    UPLOADS_BUCKET?: R2Bucket;
    AWIN_PUBLISHER_ID?: string;
    SKIMLINKS_PUBLISHER_ID?: string;
    ADMIN_EMAILS?: string;
    INGEST_SECRET?: string;
  }
}

export {};
