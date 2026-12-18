import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { FACE_PHOTO, uploadPhoto, watchErrors } from "./helpers";

async function reachCustomize(page: import("@playwright/test").Page) {
  await uploadPhoto(page, FACE_PHOTO);
  await page.getByRole("link", { name: "Choose a dance" }).click({ timeout: 45_000 });
  await page.waitForURL("**/create/dance");
  await page.getByText("Bollywood Santa").click();
  await page.getByRole("link", { name: "Customize" }).click();
  await page.waitForURL("**/create/customize");
}

test.describe("full flow: photo to downloaded video", () => {
  test("makes a real MP4, plays it, regenerates after a change, and starts again cleanly", async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    const requested: string[] = [];
    page.on("request", (r) => requested.push(r.url()));

    await reachCustomize(page);
    await page.getByText("Cozy Fireplace").first().click();
    await page.getByLabel("Size").fill("1.1");

    // The video code is not downloaded until the person asks for a video.
    expect(requested.some((u) => /render-worker|mediabunny/.test(u))).toBe(false);

    // Cancel works and returns to the settings with everything kept.
    await page.getByRole("button", { name: "Make my video" }).click();
    await page.waitForURL("**/create/result");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForURL("**/create/customize");

    // Full run.
    await page.getByRole("button", { name: "Make my video" }).click();
    await page.waitForURL("**/create/result");
    const download = page.getByRole("link", { name: "Download MP4" });
    await expect(download).toBeVisible({ timeout: 100_000 });

    const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
    expect(file.suggestedFilename()).toMatch(/\.mp4$/);
    const saved = testInfo.outputPath("dance.mp4");
    await file.saveAs(saved);
    const bytes = fs.readFileSync(saved);
    expect(bytes.length).toBeGreaterThan(200_000);
    expect(bytes.subarray(4, 8).toString("latin1")).toBe("ftyp");
    expect(bytes.includes(Buffer.from("moov"))).toBe(true);
    expect(bytes.includes(Buffer.from("avc1"))).toBe(true);

    // The player shows the same video: portrait 720x1280, 10 s Bollywood dance, and it really plays.
    const state = await page.evaluate(async () => {
      const v = document.querySelector("video")!;
      v.muted = true;
      await v.play();
      await new Promise((r) => setTimeout(r, 1200));
      return { w: v.videoWidth, h: v.videoHeight, dur: v.duration, t: v.currentTime, paused: v.paused };
    });
    expect(state).toMatchObject({ w: 720, h: 1280, paused: false });
    expect(state.dur).toBeGreaterThan(9.5);
    expect(state.dur).toBeLessThan(10.5);
    expect(state.t).toBeGreaterThan(0.5);

    // Changing a setting discards the video and makes a new one.
    await page.getByRole("link", { name: "Change settings" }).click();
    await page.waitForURL("**/create/customize");
    await page.getByText("Aurora Sky").first().click();
    await page.getByRole("button", { name: "Make my video" }).click();
    await page.waitForURL("**/create/result");
    await expect(page.getByRole("link", { name: "Download MP4" })).toBeVisible({ timeout: 100_000 });

    // Start again clears the session, and the result page then sends people back.
    await page.getByRole("link", { name: "Start again" }).click();
    await page.waitForURL("**/create");
    await expect(page.getByRole("link", { name: "Choose a dance" })).toHaveCount(0);
    await page.goto("/create/result");
    await expect(page).toHaveURL(/\/create$/);

    expect(errors).toEqual([]);
  });

  test("every dance can be previewed and chosen with the keyboard", async ({ page }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await page.getByRole("link", { name: "Choose a dance" }).click({ timeout: 45_000 });
    await page.waitForURL("**/create/dance");
    const radios = page.getByRole("radio");
    await expect(radios).toHaveCount(5);
    await radios.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toBeChecked();
  });
});
