import type { D1Database, R2Bucket, RateLimit } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB?: D1Database;
    AUTH_URL?: string;
    AUTH_SECRET?: string;
    NEXT_PUBLIC_SITE_URL?: string;
    UPLOADS_BUCKET?: R2Bucket;
    AWIN_PUBLISHER_ID?: string;
    SKIMLINKS_PUBLISHER_ID?: string;
    ADMIN_EMAILS?: string;
    INGEST_SECRET?: string;
    TURNSTILE_SECRET_KEY?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    TELEGRAM_BOT_TOKEN?: string;
    TELEGRAM_CHAT_ID?: string;
    TELEGRAM_TEMP_THRESHOLD?: string;
    RL_AUTH?: RateLimit;
    RL_WRITE?: RateLimit;
  }
}

export {};
