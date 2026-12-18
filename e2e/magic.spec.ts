import { expect, test } from "@playwright/test";

const html = (page: import("@playwright/test").Page) => page.locator("html");

test.describe("magic effects", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Your Face");
  });

  test("tapping Santa does not break the page", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Santa floats and drifts with the cursor, so he is never "stable" in Playwright's sense
    await page.locator("[data-santa-hit]").click({ force: true });
    await page.locator("[data-santa-hit]").click({ force: true });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("SANTA SURPRISE runs the show, ends on MERRY CHRISTMAS and returns to normal", async ({ page }) => {
    await page.getByRole("button", { name: /santa surprise/i }).click();
    await expect(html(page)).toHaveAttribute("data-magic", "surprise");
    await expect(page.getByRole("button", { name: /Back to normal/ }).first()).toBeVisible();
    await expect(page.locator(".merry")).toHaveCount(0);
    // the finale arrives after about 10 seconds
    await expect(page.locator(".merry")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Merry Christmas!", { exact: true })).toBeAttached();

    await page.getByRole("button", { name: /Back to normal/ }).last().click();
    await expect(html(page)).toHaveAttribute("data-magic", "normal");
    await expect(page.locator(".merry")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /santa surprise/i })).toBeVisible();
  });

  test("Escape leaves Surprise mode", async ({ page }) => {
    await page.getByRole("button", { name: /santa surprise/i }).click();
    await expect(html(page)).toHaveAttribute("data-magic", "surprise");
    await page.keyboard.press("Escape");
    await expect(html(page)).toHaveAttribute("data-magic", "normal");
  });

  test("the effect layers never block clicks on the page", async ({ page }) => {
    await page.getByRole("button", { name: /santa surprise/i }).click();
    await page.waitForTimeout(1500);
    for (const sel of [".surprise-btn", 'a[href="/create"]']) {
      const blocked = await page.evaluate((s) => {
        const el = document.querySelector(s) as HTMLElement;
        el.scrollIntoView({ block: "center" });
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit && !el.contains(hit) ? (hit as HTMLElement).className : null;
      }, sel);
      expect(blocked, `${sel} is covered`).toBeNull();
    }
    await page.getByRole("link", { name: /Create Your Dancing Santa/ }).first().scrollIntoViewIfNeeded();
    await page.getByRole("link", { name: /Create Your Dancing Santa/ }).first().click();
    await expect(page).toHaveURL(/\/create$/);
  });

  test("music starts only when asked, and can be turned off", async ({ page }) => {
    const toggle = page.getByRole("button", { name: /Music (on|off)/ });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    // the beat detector drives --beat on the lights while music plays
    await expect
      .poll(async () => page.evaluate(() => document.querySelector("[data-beat]")?.getAttribute("style") ?? ""), {
        timeout: 8000,
      })
      .toContain("--beat");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  test("effects do not leak: leaving Surprise mode stops its timers", async ({ page }) => {
    await page.getByRole("button", { name: /santa surprise/i }).click();
    await page.keyboard.press("Escape");
    // wait past the point where the finale would have fired
    await page.waitForTimeout(11_000);
    await expect(page.locator(".merry")).toHaveCount(0);
    await expect(html(page)).toHaveAttribute("data-magic", "normal");
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the show still works, calmly, and no effect canvas animates", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /santa surprise/i }).click();
    await expect(html(page)).toHaveAttribute("data-magic", "surprise");
    await expect(page.locator(".merry")).toBeVisible({ timeout: 15_000 });
    // the fireworks canvas is never drawn on
    const painted = await page.evaluate(() => {
      const c = document.querySelector('canvas[class*="z-[25]"]') as HTMLCanvasElement | null;
      if (!c) return false;
      const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4000) if (d[i] > 0) return true;
      return false;
    });
    expect(painted).toBe(false);
    await page.keyboard.press("Escape");
    await expect(html(page)).toHaveAttribute("data-magic", "normal");
  });
});
