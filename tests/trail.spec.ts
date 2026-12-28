import { test, expect } from "@playwright/test";
test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);
test("jump, score, retry and return to the demo with the keyboard", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Play")).toBeVisible();
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 1000)),
  );
  await page.keyboard.press("Space");
  await page.clock.runFor(1590);
  await page.keyboard.press("Space");
  await page.clock.runFor(850);
  await expect(page.getByText("Score 01 · Best 01")).toBeVisible();
  await page.clock.runFor(3000);
  await expect(button("Retry")).toBeVisible();
  await button("Retry").click();
  await expect(page.getByText("Score 00 · Best 01")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("Play")).toBeVisible();
});
test("phone tap starts a paused reduced-motion scene and pause freezes the run", async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  );
  await page.goto("/");
  const trail = page.getByRole("button", { name: /Mountain trail/ });
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  // Tap the ground: the words and the glass stand above it.
  const box = (await trail.boundingBox())!;
  await trail.tap({ position: { x: box.width / 2, y: box.height - 24 } });
  await page.getByRole("button", { name: "Pause" }).tap();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  const position = await trail.getAttribute("style");
  await page.waitForTimeout(150);
  expect(await trail.getAttribute("style")).toBe(position);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.close();
});

for (const [width, height] of [
  [1280, 720],
  [390, 844],
  [320, 640],
])
  test(`the glass never covers the game at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeVisible();
    // Measure where the glass comes to rest, not where it arrives from.
    await page.evaluate(() =>
      Promise.all(
        document
          .querySelector(".hero")!
          .getAnimations({ subtree: true })
          .map((a) => a.finished),
      ),
    );
    const room = await page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const cat = box(".cat");
      // Art pixels: the cat is 19 tall and its jump rises 31 more. It is
      // measured from where it stands, as the demo may be in mid-air.
      const apex = box(".player").bottom - (cat.height / 19) * (19 + 31);
      return {
        gap: apex - box(".pane").bottom,
        // The name stands in the open sky, clear of both corners of the nav.
        headroom: box("h1").top - box("nav").bottom,
        ground: box(".hero").bottom,
        wide: document.documentElement.scrollWidth,
      };
    });
    expect(room.gap).toBeGreaterThan(0);
    expect(room.headroom).toBeGreaterThan(0);
    expect(room.ground).toBeLessThanOrEqual(height);
    expect(room.wide).toBe(width);
  });

test("play brings the trail into a short window, and Space lets the page scroll once it is gone", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  const ground = () =>
    page
      .locator(".stage")
      .evaluate((el) => el.getBoundingClientRect().bottom - innerHeight);
  expect(await ground()).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(ground).toBeLessThanOrEqual(1);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    scrollTo({ top: 900, behavior: "instant" });
  });
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(900);
  await expect(page.locator(".score")).toHaveCount(0);
});
