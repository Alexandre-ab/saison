import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn() }));
vi.mock("@/lib/cloudflare", () => ({ getCloudflareEnv: mocks.getCloudflareEnv }));

import { verifyTurnstileToken } from "./turnstile";

const fetchMock = vi.fn();

beforeEach(() => {
  mocks.getCloudflareEnv.mockReset().mockResolvedValue({ TURNSTILE_SECRET_KEY: "secret-cf" });
  fetchMock.mockReset().mockResolvedValue(Response.json({ success: true }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TURNSTILE_SECRET_KEY", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("verifyTurnstileToken", () => {
  it("ignore la vérification sans clé secrète", async () => {
    mocks.getCloudflareEnv.mockResolvedValue(null);
    expect(await verifyTurnstileToken(null)).toEqual({ ok: true, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse un jeton vide ou trop long sans appeler Cloudflare", async () => {
    for (const token of [null, undefined, "", "x".repeat(2049)]) {
      expect(await verifyTurnstileToken(token)).toEqual({ ok: false });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoie secret, response et remoteip, et accepte success: true", async () => {
    expect(await verifyTurnstileToken("jeton", "203.0.113.7")).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(Object.fromEntries(init.body)).toEqual({
      secret: "secret-cf",
      response: "jeton",
      remoteip: "203.0.113.7",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("lit process.env si le binding est absent", async () => {
    mocks.getCloudflareEnv.mockResolvedValue({});
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret-env");
    await verifyTurnstileToken("jeton");
    expect(fetchMock.mock.calls[0]![1].body.get("secret")).toBe("secret-env");
  });

  it("refuse un échec, une réponse inattendue ou une erreur réseau", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] })
    );
    expect(await verifyTurnstileToken("jeton")).toEqual({ ok: false });
    fetchMock.mockResolvedValueOnce(Response.json({ success: "true" }));
    expect(await verifyTurnstileToken("jeton")).toEqual({ ok: false });
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 502 }));
    expect(await verifyTurnstileToken("jeton")).toEqual({ ok: false });
    fetchMock.mockRejectedValueOnce(new DOMException("Délai dépassé", "TimeoutError"));
    expect(await verifyTurnstileToken("jeton")).toEqual({ ok: false });
  });
});
