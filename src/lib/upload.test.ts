import { describe, expect, it } from "vitest";
import {
  detectImageExtension,
  getUploadContentType,
  isSafeUploadFilename,
} from "./upload";

describe("detectImageExtension", () => {
  it("reconnaît les en-têtes JPEG, PNG et WebP", () => {
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const webp = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from("WEBP", "ascii"),
    ]);

    expect(detectImageExtension(jpeg)).toBe("jpg");
    expect(detectImageExtension(png)).toBe("png");
    expect(detectImageExtension(webp)).toBe("webp");
  });

  it("rejette les fichiers SVG, texte ou tronqués", () => {
    expect(detectImageExtension(Buffer.from("<svg><script>alert(1)</script></svg>"))).toBeNull();
    expect(detectImageExtension(Buffer.from("hello world 1234"))).toBeNull();
    expect(detectImageExtension(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});

describe("isSafeUploadFilename & getUploadContentType", () => {
  it("accepte uniquement les UUID suivis d'une extension autorisée", () => {
    const valid = "123e4567-e89b-12d3-a456-426614174000.webp";
    expect(isSafeUploadFilename(valid)).toBe(true);
    expect(getUploadContentType(valid)).toBe("image/webp");

    expect(isSafeUploadFilename("../secret.png")).toBe(false);
    expect(isSafeUploadFilename("123e4567-e89b-12d3-a456-426614174000.svg")).toBe(false);
    expect(getUploadContentType("evil.jpg")).toBeNull();
  });
});
