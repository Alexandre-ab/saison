import { describe, expect, it } from "vitest";
import {
  feedSourcePatchSchema,
  feedSourceSchema,
  feedSourceSyncSchema,
  isSafeFeedUrl,
} from "@/lib/feed-source-schemas";

const valid = {
  name: "Awin — Zalando FR",
  url: "https://productdata.awin.com/datafeed/download/apikey/xxx/fid/123/format/csv/compression/gzip/",
  network: "awin",
};

describe("isSafeFeedUrl", () => {
  it("accepte une URL https:// publique", () => {
    expect(isSafeFeedUrl(valid.url)).toBe(true);
    expect(isSafeFeedUrl("https://flux.exemple.fr/catalogue.csv.gz")).toBe(true);
  });

  it("bloque http://, identifiants intégrés et schémas exotiques", () => {
    expect(isSafeFeedUrl("http://flux.exemple.fr/feed.csv")).toBe(false);
    expect(isSafeFeedUrl("https://user:pass@flux.exemple.fr/feed.csv")).toBe(false);
    expect(isSafeFeedUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeFeedUrl("pas une url")).toBe(false);
  });

  it("bloque localhost, noms internes et IP privées (y compris encodées)", () => {
    for (const url of [
      "https://localhost/feed.csv",
      "https://api.localhost/feed.csv",
      "https://nas.local/feed.csv",
      "https://intranet/feed.csv",
      "https://127.0.0.1/feed.csv",
      "https://2130706433/feed.csv",
      "https://0x7f.0.0.1/feed.csv",
      "https://10.0.0.8/feed.csv",
      "https://172.20.1.1/feed.csv",
      "https://192.168.1.10/feed.csv",
      "https://169.254.169.254/latest/meta-data",
      "https://100.64.0.1/feed.csv",
      "https://0.0.0.0/feed.csv",
      "https://[::1]/feed.csv",
      "https://[fd00::1]/feed.csv",
    ]) {
      expect(isSafeFeedUrl(url), url).toBe(false);
    }
  });

  it("accepte une IP publique", () => {
    expect(isSafeFeedUrl("https://8.8.8.8/feed.csv")).toBe(true);
  });
});

describe("feedSourceSchema", () => {
  it("applique les valeurs par défaut", () => {
    expect(feedSourceSchema.parse(valid)).toMatchObject({ minDiscount: 25, active: true, network: "awin" });
  });

  it("borne la remise minimale et le réseau", () => {
    expect(feedSourceSchema.safeParse({ ...valid, minDiscount: 9 }).success).toBe(false);
    expect(feedSourceSchema.safeParse({ ...valid, minDiscount: 91 }).success).toBe(false);
    expect(feedSourceSchema.safeParse({ ...valid, minDiscount: 40 }).success).toBe(true);
    expect(feedSourceSchema.safeParse({ ...valid, network: "skimlinks" }).success).toBe(false);
    expect(feedSourceSchema.safeParse({ ...valid, name: "A" }).success).toBe(false);
    expect(feedSourceSchema.safeParse({ ...valid, url: "http://flux.exemple.fr/a.csv" }).success).toBe(false);
  });
});

describe("feedSourcePatchSchema", () => {
  it("accepte actif et/ou remise minimale", () => {
    expect(feedSourcePatchSchema.safeParse({ active: false }).success).toBe(true);
    expect(feedSourcePatchSchema.safeParse({ minDiscount: 30 }).success).toBe(true);
  });

  it("refuse un corps vide ou des champs de synchro", () => {
    expect(feedSourcePatchSchema.safeParse({}).success).toBe(false);
    expect(feedSourcePatchSchema.safeParse({ lastSummary: "x" }).success).toBe(false);
    expect(feedSourcePatchSchema.safeParse({ minDiscount: 95 }).success).toBe(false);
  });
});

describe("feedSourceSyncSchema", () => {
  it("n'accepte que la date et le résumé de synchro", () => {
    const parsed = feedSourceSyncSchema.parse({
      lastSyncedAt: "2026-12-18T06:00:00.000Z",
      lastSummary: "12 ajoutées · 4 doublons",
    });
    expect(parsed.lastSyncedAt).toBeInstanceOf(Date);
    expect(
      feedSourceSyncSchema.safeParse({ lastSyncedAt: "2026-12-18T06:00:00Z", lastSummary: "ok", active: true }).success
    ).toBe(false);
    expect(feedSourceSyncSchema.safeParse({ lastSyncedAt: "hier", lastSummary: "ok" }).success).toBe(false);
  });
});
