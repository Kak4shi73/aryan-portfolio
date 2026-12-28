import { expect, test, type Page } from "@playwright/test";

test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);

/** Scrolls at once, to where an element's top stands this far down the window. */
const show = (page: Page, selector: string, down: number) =>
  page.locator(selector).evaluate((el, down) => {
    const top = el.getBoundingClientRect().top + scrollY - innerHeight * down;
    scrollTo({ top, behavior: "instant" });
  }, down);
const jump = (page: Page, top: number) =>
  page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
const css = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate(
      (el, property) => getComputedStyle(el).getPropertyValue(property),
      property,
    );
const still = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;

test("the sun sets as the window is left, and rises on the way back", async ({
  page,
}) => {
  await page.goto("/");
  const disc = () => css(page, ".dawn .sun path", "transform");
  const glow = async () => Number(await css(page, ".afterglow", "opacity"));
  expect(await disc()).toMatch(still);
  expect(await glow()).toBe(0);
  await jump(
    page,
    await page.locator(".hero").evaluate((el) => el.clientHeight),
  );
  await expect.poll(glow).toBeCloseTo(0.9, 2);
  expect(await disc()).not.toMatch(still);
  await jump(page, 0);
  await expect.poll(glow).toBe(0);
  expect(await disc()).toMatch(still);
});

test("the year is climbed, and the lake's bars answer", async ({ page }) => {
  await page.goto("/");
  const total = page.locator(".range-total");
  // The table read aloud holds the figure however far the climb has come.
  const caption = await page.locator(".activity caption").textContent();
  const whole = caption!.split(" ")[0];
  // Below the fold it has been taken apart.
  await expect(total).toHaveText("0");
  await show(page, ".range", 0.2);
  await expect(total).not.toHaveText("0");
  await expect(total).not.toHaveText(whole);
  expect(await css(page, ".range-week i", "transform")).toContain(
    "matrix(1, 0, 0, 0,",
  );
  await expect(total).toHaveText(whole);
  await expect.poll(() => css(page, ".range-flag", "opacity")).toBe("1");
  await expect
    .poll(() => css(page, ".range-week i", "transform"))
    .toMatch(still);
});

test("the dot climbs from 2022 to Now and draws the trail", async ({
  page,
}) => {
  await page.goto("/");
  const gap = () =>
    page.locator(".education li").evaluateAll((rows) => {
      const middle = (el: Element) => {
        const box = el.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      const dot = middle(rows[0].querySelector(".climber")!);
      return rows.map((row) =>
        Math.round(Math.abs(dot - middle(row.querySelector(".waypoint")!))),
      );
    });
  await expect.poll(async () => (await gap())[2]).toBeLessThanOrEqual(1);
  await show(page, ".education", 0.3);
  await expect.poll(async () => (await gap())[0]).toBeLessThanOrEqual(1);
  await expect
    .poll(() =>
      page
        .locator(".education li")
        .evaluateAll((rows) =>
          rows.map((row) => row.getAttribute("style") || "").join(""),
        ),
    )
    .not.toContain("--climbed");
});

test("the lake opens at the end of the page and closes on the way up", async ({
  page,
}) => {
  await page.goto("/");
  const clip = () => css(page, ".lake .dusk", "clip-path");
  await expect.poll(clip).toContain("40px");
  await jump(page, 1e6);
  await expect.poll(clip).toMatch(/^inset\(0%/);
  expect(await clip()).not.toContain("round");
  await jump(page, 0);
  await expect.poll(clip).toContain("40px");
});

test("a first visit is counted in front of the visitor", async ({ page }) => {
  await page.goto("/");
  const count = page.locator(".visits strong");
  await expect(count).toHaveText("23");
  await jump(page, 1e6);
  await expect(count).toHaveText("24");
});

test("reduced motion shows everything finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".range-total")).not.toHaveText("0");
  await expect(page.locator(".visits strong")).toHaveText("24");
  expect(await css(page, ".climber", "transform")).toBe("none");
  expect(await css(page, ".lake .dusk", "clip-path")).toBe("none");
  await jump(page, 600);
  expect(await css(page, ".afterglow", "opacity")).toBe("0");
});

test("paper gets the finished page, and the film starts again after", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".workflow")).toHaveAttribute("data-live", "");
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  await expect(page.locator(".range-total")).not.toHaveText("0");
  await expect(page.locator(".workflow")).not.toHaveAttribute("data-live", "");
  expect(await css(page, ".education li", "--climbed")).toBe("");
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  await expect(page.locator(".workflow")).toHaveAttribute("data-live", "");
});
