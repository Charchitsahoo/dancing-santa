import { expect, test } from "@playwright/test";
import { FACE_PHOTO, blankPng, errorNotice, expectNoHorizontalScroll, uploadPhoto, watchErrors } from "./helpers";

test.describe("upload and face detection", () => {
  test("the studio steps need a photo first", async ({ page }) => {
    for (const step of ["dance", "customize", "result"]) {
      await page.goto(`/create/${step}`);
      await expect(page).toHaveURL(/\/create$/);
    }
  });

  test("choosing a file is blocked until the person gives consent", async ({ page }) => {
    await page.goto("/create");
    await expect(page.getByLabel("Choose a photo")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Browse files" })).toBeDisabled();
    await page.getByRole("checkbox").check();
    await expect(page.getByLabel("Choose a photo")).toBeEnabled();
    await expectNoHorizontalScroll(page);
  });

  test("a real face is found and the person can continue", async ({ page }) => {
    const errors = watchErrors(page);
    await uploadPhoto(page, FACE_PHOTO);
    await expect(page.getByRole("link", { name: "Choose a dance" })).toBeVisible({ timeout: 45_000 });
    expect(errors).toEqual([]);

    // Clearing the photo goes back to the empty upload screen.
    await page.getByRole("button", { name: "Clear photo" }).click();
    await expect(page.getByRole("link", { name: "Choose a dance" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Browse files" })).toBeVisible();
  });

  test("a text file renamed to .jpg is rejected by its bytes", async ({ page }) => {
    await uploadPhoto(page, { name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image at all, just text") });
    await expect(errorNotice(page)).toContainText("isn't what it says it is");
  });

  test("an empty file is rejected", async ({ page }) => {
    await uploadPhoto(page, { name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
    await expect(errorNotice(page)).toContainText("empty");
  });

  test("a file over 10 MB is rejected", async ({ page }) => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(10 * 1024 * 1024 + 10)]);
    await uploadPhoto(page, { name: "big.jpg", mimeType: "image/jpeg", buffer: big });
    await expect(errorNotice(page)).toContainText("too big");
  });

  test("an unsupported type (a GIF) is rejected", async ({ page }) => {
    await uploadPhoto(page, { name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a" + "\0".repeat(64)) });
    await expect(errorNotice(page)).toContainText(/file type|isn't what it says/);
  });

  test("a photo with no face gives a friendly message and a way to retry", async ({ page }) => {
    await uploadPhoto(page, { name: "blank.png", mimeType: "image/png", buffer: blankPng() });
    await expect(errorNotice(page)).toContainText("No face found", { timeout: 60_000 });
    await expect(page.getByRole("link", { name: "Choose a dance" })).toHaveCount(0);
  });
});
