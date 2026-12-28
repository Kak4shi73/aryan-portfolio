import { expect, test, type Page } from "@playwright/test";
import { iconPath, tools, type Tool } from "../content/tools";
test.beforeEach(async ({ page }) => {
  await page.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 3 } }),
  );
});
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator(".workflow[data-live]")).toBeAttached();
  await page.locator(".wf-stage").scrollIntoViewIfNeeded();
};
const toggle = (page: Page, name: "Pause workflow" | "Play workflow") =>
  page.getByRole("button", { name }).click();

test("workflow pauses and resumes across scrolling and reduced motion", async ({
  page,
}) => {
  await open(page);
  const stage = page.locator(".wf-stage");
  await toggle(page, "Pause workflow");
  const pose = () => stage.innerHTML();
  const paused = await pose();
  await page.waitForTimeout(200);
  expect(await pose()).toBe(paused);
  await toggle(page, "Play workflow");
  await expect.poll(pose).not.toBe(paused);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(stage).not.toBeInViewport();
  await page.waitForTimeout(100);
  const away = await pose();
  await page.waitForTimeout(180);
  expect(await pose()).toBe(away);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".workflow button:visible")).toHaveCount(0);
  await expect(page.locator(".wf-picture")).toHaveCSS("opacity", "1");
  await expect(page.locator(".wf-headline")).toHaveText("Let it fly.");
  await expect(page.locator(".wf-draft [data-l]").first()).toHaveCSS(
    "opacity",
    "0",
  );
  for (const caption of await page.locator(".wf-phase").all())
    await expect(caption).toHaveCSS("opacity", "1");
});
test("each stop shows its beat's finished picture while paused", async ({
  page,
}) => {
  await open(page);
  await toggle(page, "Pause workflow");
  const shows = async (name: string, beat: number) => {
    await page.locator(".workflow").getByRole("button", { name }).click();
    await expect(page.locator(".wf-stage")).toHaveAttribute(
      "data-beat",
      String(beat),
    );
    await expect(page.locator(".wf-phase").nth(beat)).toHaveCSS("opacity", "1");
  };
  const all = async (selector: string, opacity: string) => {
    for (const element of await page.locator(selector).all())
      await expect(element).toHaveCSS("opacity", opacity);
  };
  await shows("Plan", 0);
  await expect(page.locator(".wf-stamp")).toHaveCSS("opacity", "1");
  await shows("3 agents", 1);
  await expect(page.locator(".wf-tag")).toHaveCount(3);
  await all(".wf-tag", "1");
  await shows("My edit", 2);
  await all(".wf-final [data-l]", "1");
  await all(".wf-draft [data-l]", "0");
  await shows("Ship", 3);
  await expect(page.locator(".wf-live")).toHaveCSS("opacity", "1");
});
test("the thread takes keys and the page can be dragged", async ({ page }) => {
  await open(page);
  await toggle(page, "Pause workflow");
  const slider = page.getByRole("slider", { name: "Workflow history" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".wf-stage")).toHaveAttribute("data-beat", "1");
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuenow", "0");
  const box = (await page.locator(".wf-bench").boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, y, { steps: 12 });
  await page.mouse.up();
  await expect
    .poll(async () => Number(await slider.getAttribute("aria-valuenow")))
    .toBeGreaterThan(20);
});
test("without scripts the workflow is finished and has no controls", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  await context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 3 } }),
  );
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".wf-headline")).toHaveText("Let it fly.");
  await expect(page.locator(".wf-phase")).toHaveCount(4);
  for (const caption of await page.locator(".wf-phase").all()) {
    await expect(caption).toBeVisible();
    await expect(caption).toHaveCSS("opacity", "1");
  }
  await expect(page.locator(".workflow button:visible")).toHaveCount(0);
  await context.close();
});
test.describe("touch", () => {
  test.use({ hasTouch: true });
  test("all tool assets load and touch selects the correct role", async ({
    page,
  }) => {
    const missing: string[] = [];
    page.on("response", (response) => {
      if (response.url().includes("/tools/") && !response.ok())
        missing.push(response.url());
    });
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto("/");
    const codex = page.getByRole("button", { name: "Codex", exact: true });
    await codex.scrollIntoViewIfNeeded();
    await codex.tap();
    await expect(codex).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".explain")).toContainText("pair with Codex");
    // Marks are masks and backgrounds: ask for each one to be sure it exists.
    for (const tool of Object.keys(tools) as Tool[]) {
      const response = await page.request.get(iconPath(tool));
      expect(response.ok(), tool).toBe(true);
    }
    expect(missing).toEqual([]);
  });
});
