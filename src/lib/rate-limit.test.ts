import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn() }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));

import {
  checkMemoryRateLimit,
  checkRateLimit,
  enforceRateLimit,
  getClientRateLimitKey,
  normalizeIpForRateLimit,
  RATE_LIMITS,
} from "./rate-limit";

function makeRequest(headers: Record<string, string> = {}) {
  return new Request("https://saison.local/api", { headers });
}

beforeEach(() => {
  mocks.getCloudflareEnv.mockReset().mockResolvedValue(null);
});

describe("checkMemoryRateLimit", () => {
  it("bloque au-delà de la limite puis repart à la fenêtre suivante", () => {
    const start = 1_000_000;
    const hits = [0, 1, 2, 3].map((i) => checkMemoryRateLimit("fenetre", 3, start + i));
    expect(hits).toEqual([true, true, true, false]);
    expect(checkMemoryRateLimit("fenetre", 3, start + 59_999)).toBe(false);
    expect(checkMemoryRateLimit("fenetre", 3, start + 60_000)).toBe(true);
  });

  it("compte chaque clé séparément", () => {
    expect(checkMemoryRateLimit("a", 1, 5_000_000)).toBe(true);
    expect(checkMemoryRateLimit("a", 1, 5_000_000)).toBe(false);
    expect(checkMemoryRateLimit("b", 1, 5_000_000)).toBe(true);
  });
});

describe("getClientRateLimitKey", () => {
  it("préfère l'identifiant du membre à son IP", () => {
    const request = makeRequest({ "cf-connecting-ip": "203.0.113.7" });
    expect(getClientRateLimitKey(request, "vote", "u1")).toBe("vote:user:u1");
  });

  it("utilise cf-connecting-ip, puis la première IP de x-forwarded-for", () => {
    const forwarded = { "x-forwarded-for": "198.51.100.2, 10.0.0.1" };
    expect(
      getClientRateLimitKey(makeRequest({ ...forwarded, "cf-connecting-ip": "203.0.113.7" }), "login")
    ).toBe("login:ip:203.0.113.7");
    expect(getClientRateLimitKey(makeRequest(forwarded), "login")).toBe("login:ip:198.51.100.2");
    expect(getClientRateLimitKey(makeRequest(), "login")).toBe("login:ip:unknown");
  });
});

describe("normalizeIpForRateLimit", () => {
  it.each([
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["2001:0DB8:0001:0002::1", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["2001:db8:0:0:1::", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["64:ff9b::192.0.2.1", "64:ff9b:0:0::/64"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["203.0.113.7", "203.0.113.7"],
    ["unknown", "unknown"],
    ["pas:une:ip", "pas:une:ip"],
  ])("%s → %s", (ip, expected) => {
    expect(normalizeIpForRateLimit(ip)).toBe(expected);
  });

  it("donne la même clé à deux adresses d'un même /64, pas à deux /64 différents", () => {
    const key = (ip: string) => getClientRateLimitKey(makeRequest({ "cf-connecting-ip": ip }), "login");
    expect(key("2001:db8:1:2::a")).toBe(key("2001:db8:1:2:ffff::b"));
    expect(key("2001:db8:1:2::a")).not.toBe(key("2001:db8:1:3::a"));
  });
});

describe("checkRateLimit & enforceRateLimit", () => {
  it("utilise le binding Cloudflare quand il existe", async () => {
    const limit = vi.fn().mockResolvedValue({ success: false });
    mocks.getCloudflareEnv.mockResolvedValue({ RL_AUTH: { limit } });
    expect(await checkRateLimit("RL_AUTH", "binding")).toBe(false);
    expect(limit).toHaveBeenCalledWith({ key: "binding" });
  });

  it("se replie en mémoire si le binding échoue", async () => {
    const limit = vi.fn().mockRejectedValue(new Error("indisponible"));
    mocks.getCloudflareEnv.mockResolvedValue({ RL_AUTH: { limit } });
    for (let i = 0; i < RATE_LIMITS.RL_AUTH; i++) {
      expect(await checkRateLimit("RL_AUTH", "panne")).toBe(true);
    }
    expect(await checkRateLimit("RL_AUTH", "panne")).toBe(false);
  });

  it("répond 429 avec Retry-After après 30 écritures", async () => {
    for (let i = 0; i < RATE_LIMITS.RL_WRITE; i++) {
      expect(await enforceRateLimit("RL_WRITE", "ecriture")).toBeNull();
    }
    const response = await enforceRateLimit("RL_WRITE", "ecriture");
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("60");
  });
});
