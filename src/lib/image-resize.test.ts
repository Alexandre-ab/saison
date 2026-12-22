import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchResizedImage, getResizedImageSrc, parseImageWidth } from "./image-resize";

const FILENAME = "123e4567-e89b-12d3-a456-426614174000.jpg";
const UPLOAD = `/api/uploads/${FILENAME}`;
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockReturnValue(undefined);
  vi.stubEnv("NEXT_PUBLIC_IMAGE_TRANSFORM_ORIGIN", "https://saison.example/");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("redimensionnement des images", () => {
  it("n'accepte que les largeurs prévues", () => {
    expect(parseImageWidth("480")).toBe(480);
    expect(parseImageWidth("800")).toBe(800);
    for (const raw of [null, "", "0480", "479", "99999", "480.0", "abc"]) {
      expect(parseImageWidth(raw), String(raw)).toBeNull();
    }
  });

  it("ne modifie que les images stockées sur le site", () => {
    expect(getResizedImageSrc(UPLOAD, 480)).toBe(`${UPLOAD}?w=480`);
    expect(getResizedImageSrc("/deals/a.webp", 480)).toBe("/deals/a.webp");
    expect(getResizedImageSrc("https://cdn.example.com/a.jpg", 480)).toBe("https://cdn.example.com/a.jpg");
  });

  it.each(["", "http://saison.example", "saison.example"])("reste inactif avec « %s »", async (origin) => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_TRANSFORM_ORIGIN", origin);
    expect(getResizedImageSrc(UPLOAD, 480)).toBe(UPLOAD);
    expect(await fetchResizedImage(FILENAME, 480)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("demande la version réduite à Cloudflare sans boucler sur ?w=", async () => {
    fetchMock.mockResolvedValue(new Response("img", { headers: { "Content-Type": "image/webp" } }));
    expect(await fetchResizedImage(FILENAME, 800)).not.toBeNull();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`https://saison.example${UPLOAD}`);
    expect(init.cf.image).toMatchObject({ width: 800, fit: "scale-down" });
  });

  it("renvoie null si Cloudflare échoue ou ne renvoie pas une image", async () => {
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 429 }));
    expect(await fetchResizedImage(FILENAME, 480)).toBeNull();
    fetchMock.mockResolvedValueOnce(new Response("<html>", { headers: { "Content-Type": "text/html" } }));
    expect(await fetchResizedImage(FILENAME, 480)).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("réseau"));
    expect(await fetchResizedImage(FILENAME, 480)).toBeNull();
  });
});
