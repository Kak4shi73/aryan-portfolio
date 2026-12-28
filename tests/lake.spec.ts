import { test, expect, type Page } from "@playwright/test";
import { portfolio as p } from "../content/portfolio";

test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);
async function open(page: Page) {
  await page.goto("/");
  const scene = page.getByRole("application", { name: p.dusk.scene });
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
  await page.waitForTimeout(1500);
  return scene;
}
test("a tap brings a butterfly and the cat runs to pounce on it", async ({
  page,
}) => {
  const scene = await open(page);
  await expect(page.locator("footer button")).toHaveCount(0);
  const butterfly = page.locator(".butterfly");
  const box = (await scene.boundingBox())!;
  await scene.click({
    position: { x: box.width * 0.2, y: box.height * 0.62 },
  });
  await expect(butterfly).toHaveCSS("opacity", "1");
  await expect(scene).toHaveAttribute("data-act", "leap", { timeout: 10000 });
  await page.setViewportSize({ width: 700, height: 800 });
  await expect
    .poll(() =>
      scene
        .locator("canvas")
        .evaluate(
          (canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth,
        ),
    )
    .toBeGreaterThanOrEqual(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(butterfly).toHaveCSS("opacity", "0");
  await expect(scene.locator("canvas")).toHaveCount(0);
});
test("the keyboard sends the cat running and makes it jump", async ({
  page,
}) => {
  const scene = await open(page);
  await scene.focus();
  await expect(scene).toHaveAccessibleDescription(p.dusk.keys);
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press("ArrowRight");
  await expect(scene).toHaveAttribute("data-act", "run");
  await page.waitForTimeout(2200);
  await page.keyboard.press("Space");
  await expect(scene).toHaveAttribute("data-act", "leap");
  expect(await page.evaluate(() => scrollY)).toBe(before);
});
test("the signature and icon links have accessible names and correct destinations", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(
    footer.getByRole("img", { name: "Aryan", exact: true }),
  ).toBeVisible();
  const links = footer.locator(".contacts");
  await expect(links.getByRole("link")).toHaveCount(3);
  for (const [name, url] of [
    [p.mail, "mailto:" + p.email],
    [p.github, "https://github.com/" + p.account],
    [p.network, "https://x.com/" + p.x],
  ]) {
    const link = links.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", url);
    await expect(link).toHaveText("");
  }
  await expect(footer.locator("time")).toHaveText(/\d\d:\d\d:\d\d IST/);
  // A first visit reads one short until the counter is in view and blinks.
  await footer.locator(".visits").scrollIntoViewIfNeeded();
  await expect(footer.locator(".visits")).toContainText("24 visitors");
});

for (const width of [390, 360, 320])
  test(`contact fits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    expect(
      await page
        .locator("footer")
        .evaluate((footer) => footer.scrollWidth - footer.clientWidth),
    ).toBe(0);
    for (const control of await page.locator("footer a, footer button").all()) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(40);
      expect(box.width).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  });
