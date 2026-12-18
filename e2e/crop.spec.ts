import { expect, test, type Page } from "@playwright/test";
import { FACE_PHOTO, expectNoHorizontalScroll, uploadPhoto, watchErrors } from "./helpers";

const previewHeading = (page: Page) => page.getByRole("heading", { name: "Does this look right?" });
const editorHeading = (page: Page) => page.getByRole("heading", { name: "Position your face inside the frame." });
const zoomReadout = (page: Page) => page.locator('label[for="crop-zoom"] + span');
const rotationReadout = (page: Page) => page.locator('label[for="crop-rotation"] + span');

/** What the cropped-photo canvas currently shows, as a string we can compare. */
const croppedPixels = (page: Page) =>
  page.getByRole("img", { name: "Your cropped photo" }).evaluate((c) => (c as HTMLCanvasElement).toDataURL("image/png"));

/** A clear photo is framed automatically and shows the preview. */
async function toPreview(page: Page) {
  await expect(previewHeading(page)).toBeVisible({ timeout: 60_000 });
}

/** Adjust Crop opens the manual editor, whatever automatic detection found. */
async function toEditor(page: Page) {
  await toPreview(page);
  await page.getByRole("button", { name: "Adjust Crop" }).click();
  await expect(editorHeading(page)).toBeVisible();
  await expect(page.getByTestId("crop-stage").locator("img")).toBeVisible();
}

/** Real touch input through the browser's own touch events (not mouse events). One gesture = one session. */
async function gesture(page: Page, steps: Array<Array<{ x: number; y: number }>>) {
  const cdp = await page.context().newCDPSession(page);
  const points = (list: Array<{ x: number; y: number }>) => list.map((p, id) => ({ x: p.x, y: p.y, id }));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(steps[0]) });
  for (const step of steps.slice(1)) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(step) });
    await page.waitForTimeout(30); // the cropper applies moves once per animation frame
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test.describe("crop editor", () => {
  test("a clear photo is framed automatically and shows Retake, Adjust Crop and Confirm", async ({ page }) => {
    const errors = watchErrors(page);
    await uploadPhoto(page, FACE_PHOTO);
    await toPreview(page);
    await expect(page.getByRole("img", { name: "Your cropped photo" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Cut-out of the face that will go on Santa" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Retake" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Adjust Crop" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.getByRole("link", { name: "Confirm" }).click();
    await page.waitForURL("**/create/dance");
    expect(errors).toEqual([]);
  });

  test("Retake goes back to choosing a photo, from the preview and from the editor", async ({ page }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await toPreview(page);
    await page.getByRole("button", { name: "Retake" }).click();
    await expect(page.getByRole("button", { name: "Browse files" })).toBeVisible();

    await page.getByLabel("Choose a photo").setInputFiles(FACE_PHOTO);
    await toEditor(page);
    await page.getByRole("button", { name: "Retake" }).click();
    await expect(page.getByRole("button", { name: "Browse files" })).toBeVisible();
  });

  test("Adjust Crop opens a working editor; Cancel keeps the earlier crop", async ({ page }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await toPreview(page);
    const before = await croppedPixels(page);

    await page.getByRole("button", { name: "Adjust Crop" }).click();
    await expect(editorHeading(page)).toBeVisible();
    await expect(page.getByText("Position your face inside the frame.")).toBeVisible();
    await expect(page.getByTestId("crop-guide")).toBeVisible();

    // Zoom buttons and the slider move the readout.
    const start = parseFloat((await zoomReadout(page).innerText()).replace("×", ""));
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect.poll(async () => parseFloat((await zoomReadout(page).innerText()).replace("×", ""))).toBeGreaterThan(start);
    // Rotation buttons turn the photo a quarter turn.
    await page.getByRole("button", { name: "Rotate 90 degrees right" }).click();
    await expect(rotationReadout(page)).toHaveText("90°");
    await page.getByRole("button", { name: "Rotate 90 degrees left" }).click();
    await expect(rotationReadout(page)).toHaveText("0°");

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(previewHeading(page)).toBeVisible();
    expect(await croppedPixels(page)).toBe(before);
  });

  test("a changed crop becomes the image the face is built from", async ({ page }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await toPreview(page);
    const before = await croppedPixels(page);
    const spriteBefore = await page
      .getByRole("img", { name: "Cut-out of the face that will go on Santa" })
      .evaluate((c) => (c as HTMLCanvasElement).toDataURL());

    await page.getByRole("button", { name: "Adjust Crop" }).click();
    await expect(editorHeading(page)).toBeVisible();
    await page.getByRole("button", { name: "Rotate 90 degrees right" }).click();
    await page.getByRole("button", { name: "Preview crop" }).click();
    await expect(previewHeading(page)).toBeVisible({ timeout: 30_000 });

    expect(await croppedPixels(page)).not.toBe(before);
    const spriteAfter = await page
      .getByRole("img", { name: "Cut-out of the face that will go on Santa" })
      .evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    expect(spriteAfter).not.toBe(spriteBefore);
  });

  test("dragging the photo with the mouse or a finger moves the crop", async ({ page, isMobile }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await toEditor(page);
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();

    const stage = page.getByTestId("crop-stage");
    await stage.scrollIntoViewIfNeeded();
    const box = (await stage.boundingBox())!;
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const img = stage.locator("img");
    const posBefore = (await img.boundingBox())!;

    if (isMobile) {
      await gesture(
        page,
        Array.from({ length: 9 }, (_, i) => [{ x: centre.x - i * 6, y: centre.y + i * 4 }]),
      );
    } else {
      await page.mouse.move(centre.x, centre.y);
      await page.mouse.down();
      await page.mouse.move(centre.x - 48, centre.y + 32, { steps: 8 });
      await page.mouse.up();
    }
    await expect
      .poll(async () => {
        const now = (await img.boundingBox())!;
        return Math.hypot(now.x - posBefore.x, now.y - posBefore.y);
      })
      .toBeGreaterThan(10);
  });

  test("pinching with two fingers zooms (touch screens)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "needs a touch screen");
    await uploadPhoto(page, FACE_PHOTO);
    await toEditor(page);
    const stage = page.getByTestId("crop-stage");
    await stage.scrollIntoViewIfNeeded();
    const box = (await stage.boundingBox())!;
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const before = parseFloat((await zoomReadout(page).innerText()).replace("×", ""));

    await gesture(
      page,
      Array.from({ length: 11 }, (_, i) => [
        { x: c.x - 30 - i * 8, y: c.y },
        { x: c.x + 30 + i * 8, y: c.y },
      ]),
    );

    await expect
      .poll(async () => parseFloat((await zoomReadout(page).innerText()).replace("×", "")))
      .toBeGreaterThan(before + 0.3);
  });

  test("the editor fits the screen without sideways scrolling and its controls are reachable", async ({ page }) => {
    await uploadPhoto(page, FACE_PHOTO);
    await toEditor(page);
    await expectNoHorizontalScroll(page);
    for (const name of ["Zoom in", "Zoom out", "Rotate 90 degrees left", "Rotate 90 degrees right", "Preview crop", "Retake"]) {
      const b = page.getByRole("button", { name });
      await b.scrollIntoViewIfNeeded();
      const r = (await b.boundingBox())!;
      expect(r.width).toBeGreaterThanOrEqual(36);
      expect(r.height).toBeGreaterThanOrEqual(36);
    }
  });
});
