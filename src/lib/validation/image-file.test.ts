import { describe, expect, it } from "vitest";
import { UPLOAD_LIMITS } from "@/config/limits";
import { validateImageFile } from "./image-file";
import { sniffImageMime } from "./image-signature";

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d];
const WEBP = [...ascii("RIFF"), 0x24, 0x00, 0x00, 0x00, ...ascii("WEBP")];
const GIF = [...ascii("GIF89a"), 0, 0, 0, 0, 0, 0];

function ascii(s: string): number[] {
  return [...s].map((c) => c.charCodeAt(0));
}

function makeFile(bytes: number[], name: string, type: string, padTo = 64): File {
  const body = new Uint8Array(Math.max(bytes.length, padTo));
  body.set(bytes);
  return new File([body], name, { type });
}

describe("sniffImageMime", () => {
  it("recognises JPEG, PNG and WebP", () => {
    expect(sniffImageMime(new Uint8Array(JPEG))).toBe("image/jpeg");
    expect(sniffImageMime(new Uint8Array(PNG))).toBe("image/png");
    expect(sniffImageMime(new Uint8Array(WEBP))).toBe("image/webp");
  });

  it("rejects other formats and short input", () => {
    expect(sniffImageMime(new Uint8Array(GIF))).toBeNull();
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(sniffImageMime(new Uint8Array(ascii("RIFF....WAVE")))).toBeNull();
  });
});

describe("validateImageFile", () => {
  it("accepts each supported format", async () => {
    await expect(validateImageFile(makeFile(JPEG, "a.jpg", "image/jpeg"))).resolves.toEqual({
      ok: true,
      mime: "image/jpeg",
    });
    await expect(validateImageFile(makeFile(PNG, "a.png", "image/png"))).resolves.toEqual({
      ok: true,
      mime: "image/png",
    });
    await expect(validateImageFile(makeFile(WEBP, "a.webp", "image/webp"))).resolves.toEqual({
      ok: true,
      mime: "image/webp",
    });
  });

  it("trusts bytes when the browser reports no type", async () => {
    await expect(validateImageFile(makeFile(PNG, "photo.png", ""))).resolves.toEqual({
      ok: true,
      mime: "image/png",
    });
  });

  it("accepts the non-standard image/jpg type", async () => {
    const result = await validateImageFile(makeFile(JPEG, "a.jpg", "image/jpg"));
    expect(result).toEqual({ ok: true, mime: "image/jpeg" });
  });

  it("rejects empty files", async () => {
    const result = await validateImageFile(new File([], "a.jpg", { type: "image/jpeg" }));
    expect(result).toEqual({ ok: false, code: "FILE_EMPTY" });
  });

  it("rejects files over the size limit", async () => {
    const big = makeFile(JPEG, "a.jpg", "image/jpeg", UPLOAD_LIMITS.maxBytes + 1);
    expect(await validateImageFile(big)).toEqual({ ok: false, code: "FILE_TOO_LARGE" });
  });

  it("accepts a file exactly at the size limit", async () => {
    const edge = makeFile(JPEG, "a.jpg", "image/jpeg", UPLOAD_LIMITS.maxBytes);
    expect(await validateImageFile(edge)).toEqual({ ok: true, mime: "image/jpeg" });
  });

  it("rejects unsupported declared types and extensions", async () => {
    expect(await validateImageFile(makeFile(GIF, "a.gif", "image/gif"))).toEqual({
      ok: false,
      code: "UNSUPPORTED_FORMAT",
    });
    expect(await validateImageFile(makeFile(JPEG, "a.exe", ""))).toEqual({
      ok: false,
      code: "UNSUPPORTED_FORMAT",
    });
  });

  it("rejects a renamed non-image", async () => {
    const fake = makeFile(ascii("<script>alert(1)</script>"), "cute.jpg", "image/jpeg");
    expect(await validateImageFile(fake)).toEqual({ ok: false, code: "CONTENT_MISMATCH" });
  });

  it("rejects a declared type that disagrees with the bytes", async () => {
    const pngClaimingJpeg = makeFile(PNG, "a.jpg", "image/jpeg");
    expect(await validateImageFile(pngClaimingJpeg)).toEqual({
      ok: false,
      code: "CONTENT_MISMATCH",
    });
  });
});
