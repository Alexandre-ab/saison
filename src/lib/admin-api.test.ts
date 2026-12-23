import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-helpers", () => ({ getCurrentUser: async () => null }));

import { readJson } from "./admin-api";

const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request("https://saison.example/api", { method: "POST", body, headers });

/** Corps envoyé en flux, donc sans `content-length`. */
function streamed(chunks: Uint8Array[]) {
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks.shift();
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
    cancel,
  });
  const init: RequestInit & { duplex: "half" } = { method: "POST", body, duplex: "half" };
  return { request: new Request("https://saison.example/api", init), cancel };
}

describe("readJson", () => {
  it("lit un corps JSON, et retourne null s'il est vide ou illisible", async () => {
    expect(await readJson(post('{"a":"é"}'))).toEqual({ a: "é" });
    expect(await readJson(post(null))).toBeNull();
    expect(await readJson(post("{"))).toBeNull();
  });

  it("recolle un caractère coupé entre deux morceaux", async () => {
    const bytes = new TextEncoder().encode('"é"');
    expect(await readJson(streamed([bytes.slice(0, 2), bytes.slice(2)]).request)).toBe("é");
  });

  it("refuse un corps annoncé trop gros, et accepte la taille exacte", async () => {
    expect(await readJson(post("{}", { "content-length": "300000" }))).toBeNull();
    expect(await readJson(post('"12"'), 4)).toBe("12");
    expect(await readJson(post('"123"'), 4)).toBeNull();
  });

  it("arrête la lecture d'un corps trop gros sans content-length", async () => {
    const { request, cancel } = streamed(Array.from({ length: 50 }, () => new Uint8Array(1024).fill(32)));
    expect(await readJson(request, 2048)).toBeNull();
    expect(cancel).toHaveBeenCalled();
  });
});
