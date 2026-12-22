import type { D1Database, R2Bucket, RateLimit } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB?: D1Database;
    AUTH_URL?: string;
    NEXT_PUBLIC_SITE_URL?: string;
    UPLOADS_BUCKET?: R2Bucket;
    AWIN_PUBLISHER_ID?: string;
    SKIMLINKS_PUBLISHER_ID?: string;
    ADMIN_EMAILS?: string;
    INGEST_SECRET?: string;
    TURNSTILE_SECRET_KEY?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    RL_AUTH?: RateLimit;
    RL_WRITE?: RateLimit;
  }
}

export {};
