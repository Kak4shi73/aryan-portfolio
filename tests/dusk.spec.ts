import { test, expect } from "@playwright/test";
import { portfolio as p } from "../content/portfolio";
test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);
test("the closing scene comes alive and keeps moving", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (/still scene stays|WebGL.*(error|INVALID)/i.test(message.text()))
      problems.push(message.text());
  });
  await page.goto("/");
  const scene = page.getByRole("application", { name: p.dusk.scene });
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
  await page.waitForTimeout(900);
  const first = await scene.screenshot();
  await page.waitForTimeout(500);
  expect((await scene.screenshot()).equals(first)).toBe(false);
  expect(problems).toEqual([]);
});
test("the cat leaves its spot, and nothing is drawn once it is out of sight", async ({
  page,
}) => {
  await page.goto("/");
  const scene = page.getByRole("application", { name: p.dusk.scene });
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
  await expect(scene).toHaveAttribute("data-act", /walk|trot|run/, {
    timeout: 6000,
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const draws = await scene.locator("canvas").evaluate(
    (canvas: HTMLCanvasElement) =>
      new Promise<number>((done) => {
        const gl = canvas.getContext("webgl2")!;
        const draw = gl.drawArrays.bind(gl);
        let count = 0;
        gl.drawArrays = (...args) => {
          count++;
          draw(...args);
        };
        setTimeout(() => done(count), 600);
      }),
  );
  expect(draws).toBe(0);
});
test("reduced motion keeps the still picture, and can change its mind", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const scene = page.getByRole("application", { name: p.dusk.scene });
  await scene.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await expect(scene.locator("canvas")).toHaveCount(0);
  await expect(scene).toHaveCSS("background-image", /poster\.webp/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene.locator("canvas")).toHaveCount(0);
});
test("the scene returns after the graphics card drops it", async ({ page }) => {
  await page.goto("/");
  const scene = page.getByRole("application", { name: p.dusk.scene });
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
  await scene.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    canvas
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!
      .loseContext();
  });
  await expect(scene).not.toHaveAttribute("data-live", "");
  await expect(scene).toHaveAttribute("data-live", "", { timeout: 20000 });
});
