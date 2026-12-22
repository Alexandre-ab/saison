import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCloudflareEnv: vi.fn() }));
vi.mock("@/lib/cloudflare", () => mocks);

import { mirrorFeedImageToStorage } from "./feed-image";
import { isSafeUploadFilename, MAX_IMAGE_BYTES } from "./upload";

const IMAGE_URL = "https://cdn.example.com/photo.jpg?key=secret";
const ORIGINAL = { url: IMAGE_URL, mirrored: false };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

const put = vi.fn();
const fetchMock = vi.fn();
const warn = vi.spyOn(console, "warn");

const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });

beforeEach(() => {
  put.mockReset().mockResolvedValue(null);
  fetchMock.mockReset().mockImplementation(async () => new Response(JPEG));
  warn.mockReset().mockReturnValue(undefined);
  mocks.getCloudflareEnv.mockReset().mockResolvedValue({ UPLOADS_BUCKET: { put } });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("mirrorFeedImageToStorage", () => {
  it("copie l'image dans R2 avec le type déduit de son contenu", async () => {
    const result = await mirrorFeedImageToStorage(IMAGE_URL);

    expect(result.mirrored).toBe(true);
    const filename = result.url.replace("/api/uploads/", "");
    expect(isSafeUploadFilename(filename)).toBe(true);
    expect(put).toHaveBeenCalledExactlyOnceWith(filename, Buffer.from(JPEG), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  });

  it.each([
    "http://cdn.example.com/a.jpg",
    "https://localhost/a.jpg",
    "https://127.0.0.1/a.jpg",
    "https://2130706433/a.jpg",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]/a.jpg",
    "https://user:pass@cdn.example.com/a.jpg",
    "/deals/local.webp",
  ])("n'appelle jamais une adresse refusée : %s", async (url) => {
    expect(await mirrorFeedImageToStorage(url)).toEqual({ url, mirrored: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("suit une redirection publique, y compris relative", async () => {
    fetchMock.mockResolvedValueOnce(redirect("/v2/photo.jpg"));
    expect((await mirrorFeedImageToStorage(IMAGE_URL)).mirrored).toBe(true);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      IMAGE_URL,
      "https://cdn.example.com/v2/photo.jpg",
    ]);
    expect(fetchMock.mock.calls.every(([, init]) => init.redirect === "manual")).toBe(true);
  });

  it.each(["https://10.0.0.5/a.jpg", "http://cdn.example.com/a.jpg", "https://admin.internal/a.jpg"])(
    "bloque une redirection vers %s",
    async (location) => {
      fetchMock.mockResolvedValueOnce(redirect(location));
      expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(put).not.toHaveBeenCalled();
    }
  );

  it("abandonne après 3 redirections", async () => {
    fetchMock.mockImplementation(async () => redirect("https://cdn.example.com/boucle.jpg"));
    expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("refuse un contenu qui n'est pas une image, même annoncé comme tel", async () => {
    fetchMock.mockResolvedValue(
      new Response("<svg><script>alert(1)</script></svg>", { headers: { "Content-Type": "image/jpeg" } })
    );
    expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
    expect(put).not.toHaveBeenCalled();
  });

  it("interrompt le téléchargement au-delà de 5 Mo", async () => {
    const cancel = vi.fn();
    const chunk = new Uint8Array(1024 * 1024);
    chunk.set(JPEG);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
      cancel,
    });
    fetchMock.mockResolvedValue(new Response(endless));

    expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(sent).toBeLessThanOrEqual(MAX_IMAGE_BYTES + 2 * chunk.byteLength);
    expect(put).not.toHaveBeenCalled();
  });

  it("accepte une image de 5 Mo exactement", async () => {
    const bytes = new Uint8Array(MAX_IMAGE_BYTES);
    bytes.set(JPEG);
    fetchMock.mockResolvedValue(new Response(bytes));
    expect((await mirrorFeedImageToStorage(IMAGE_URL)).mirrored).toBe(true);
  });

  it.each([
    ["erreur réseau", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["réponse 404", () => fetchMock.mockResolvedValue(new Response("non", { status: 404 }))],
    ["réponse vide", () => fetchMock.mockResolvedValue(new Response(null))],
    ["écriture R2 refusée", () => put.mockRejectedValue(new Error("R2"))],
  ])("garde l'adresse d'origine : %s", async (_label, fail) => {
    fail();
    expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
  });

  it.each([null, {}])("ne télécharge rien sans R2 (env : %o)", async (env) => {
    mocks.getCloudflareEnv.mockResolvedValue(env);
    expect(await mirrorFeedImageToStorage(IMAGE_URL)).toEqual(ORIGINAL);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
