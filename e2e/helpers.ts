import { deflateSync } from "node:zlib";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

export const FACE_PHOTO = path.join(__dirname, "fixtures", "face.jpg");

/** Collects console errors and uncaught exceptions, ignoring the harmless MediaPipe info line. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("XNNPACK")) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`uncaught: ${e.message}`));
  return errors;
}

/** Opens /create, ticks the consent box and uploads a file. */
export async function uploadPhoto(
  page: Page,
  file: string | { name: string; mimeType: string; buffer: Buffer },
) {
  await page.goto("/create");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Choose a photo").setInputFiles(file);
}

/** A valid single-colour PNG with no face in it. */
export function blankPng(size = 400): Buffer {
  const crc = (buf: Buffer) => {
    let c = ~0;
    for (const b of buf) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, 170)]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

/** The app's error notice. (Next.js has its own hidden role=alert route announcer, so exclude it.) */
export function errorNotice(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)');
}

/** From the preview of an automatically framed face: press Confirm. */
export async function confirmCrop(page: Page) {
  await page.getByRole("link", { name: "Confirm" }).click({ timeout: 60_000 });
}
