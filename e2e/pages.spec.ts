import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, watchErrors } from "./helpers";

test.describe("public pages", () => {
  test("landing page tells the story and links into the studio", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Your Face");
    await expect(page.getByText("Photos are never uploaded").first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    // Every dance is offered.
    for (const name of ["Bollywood", "Hip-Hop", "Disco", "Moonwalk", "Breakdance", "Funny", "EDM Party", "Classic Christmas"]) {
      await expect(page.getByText(name).first()).toBeAttached();
    }

    await page.getByRole("link", { name: /Create Your Dancing Santa/ }).first().click();
    await expect(page).toHaveURL(/\/create$/);
    expect(errors).toEqual([]);
  });

  test("the lazy-loaded fur fades in without layout shift", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-fur", "on", { timeout: 10_000 });
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
              if (!e.hadRecentInput) total += e.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
          setTimeout(() => resolve(total), 500);
        }),
    );
    expect(cls).toBeLessThan(0.05);
  });

  test("privacy page explains what happens to photos", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("main")).toContainText(/device/i);
  });

  test("unknown pages show a friendly 404 with a way home", async ({ page }) => {
    const response = await page.goto("/definitely-not-a-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("link", { name: /home|back/i }).first()).toBeVisible();
  });

  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("face-detection files are served with the right type and caching", async ({ request }) => {
    const wasm = await request.head("/mediapipe/wasm/vision_wasm_internal.wasm");
    expect(wasm.status()).toBe(200);
    expect(wasm.headers()["content-type"]).toContain("application/wasm");
    expect(wasm.headers()["cache-control"]).toContain("max-age");
    expect((await request.head("/mediapipe/blaze_face_short_range.tflite")).status()).toBe(200);
  });
});
