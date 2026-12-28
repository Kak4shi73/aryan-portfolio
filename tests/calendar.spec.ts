import { test, expect, type Page } from "@playwright/test";
test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (r) => r.fulfill({ json: { total: 45 } })),
);
/** Distance from the middle of the cat to the middle of the newest week. */
const fromEnd = (page: Page) =>
  page.locator(".activity").evaluate((section) => {
    const middle = (s: string) => {
      const box = section.querySelector(s)!.getBoundingClientRect();
      return box.left + box.width / 2;
    };
    const plot = section.querySelector(".range-life")!.getBoundingClientRect();
    const weeks = section.querySelectorAll(
      ".range-rock.wide g[data-week]",
    ).length;
    return Math.abs(
      middle(".range-cat") - (plot.right - plot.width / weeks / 2),
    );
  });
async function toRange(page: Page) {
  await page.locator(".range").evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top - 120, behavior: "instant" });
  });
}
const growing = (page: Page) => page.locator(".range-rock g[style*=scaleY]");
const still = (page: Page) =>
  expect.poll(() => fromEnd(page), { timeout: 6000 }).toBeLessThan(2);

test("the range waits below the screen, is built once and stays", async ({
  page,
}) => {
  await page.goto("/");
  const total = page.locator(".range-total");
  await expect(total).toHaveText("0");
  await toRange(page);
  await expect(page.locator(".range-cat")).toHaveAttribute("data-stride");
  await expect(growing(page)).toHaveCount(0);
  await still(page);
  await expect(page.locator(".range-cat")).not.toHaveAttribute("data-stride");
  await expect(page.locator(".range-flag")).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo(0, 0));
  await toRange(page);
  await page.waitForTimeout(300);
  await expect(growing(page)).toHaveCount(0);
});

test("the headline is the sum of the days it draws", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const months = await page.locator(".activity tbody td").allTextContents();
  const sum = months.reduce((n, m) => n + Number(m.replaceAll(",", "")), 0);
  await expect(page.locator(".range-total")).toHaveText(
    sum.toLocaleString("en-US"),
  );
});

/** Waits for the cat to stand still on the first week, or on a later one. */
const arrive = (page: Page, first: boolean) =>
  expect
    .poll(() =>
      page.locator(".activity").evaluate((section) => {
        const at = section.querySelector<HTMLElement>(".range-x")!;
        const running = section.querySelector(".range-cat[data-stride]");
        const share = /translateX\(([\d.]+)%/.exec(at.style.transform)?.[1];
        return running ? "running" : Number(share) < 1.5;
      }),
    )
    .toBe(first);
test("a key ends the building at once and moves by weeks and days", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  await toRange(page);
  const range = page.getByRole("slider", {
    name: "Daily GitHub contributions",
  });
  await range.press("Home");
  expect(await growing(page).count()).toBe(0);
  await expect(range).toHaveAttribute("aria-valuenow", "1");
  // It faces the way it runs, so let it arrive before turning it round.
  await arrive(page, true);
  await range.press("ArrowRight");
  await expect(range).toHaveAttribute("aria-valuenow", "8");
  await expect(page.locator(".range-cat")).toHaveAttribute(
    "data-back",
    "false",
  );
  await range.press("ArrowUp");
  await expect(range).toHaveAttribute("aria-valuenow", "9");
  await arrive(page, false);
  await range.press("ArrowLeft");
  await expect(page.locator(".range-cat")).toHaveAttribute("data-back", "true");
  await range.press("Escape");
  await still(page);
  await expect(page.locator(".range-read")).toContainText("Latest seven days");
});

test("focus alone does not strand the cat", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  await toRange(page);
  await expect(page.locator(".range-cat")).toHaveAttribute("data-stride");
  await page
    .getByRole("slider", { name: "Daily GitHub contributions" })
    .focus();
  await still(page);
});

test("a moving mouse reads the week, and leaving puts it back", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  await page.mouse.move(640, 380);
  await toRange(page);
  await expect(page.locator(".range-cat")).toHaveAttribute("data-stride");
  await page.waitForTimeout(400);
  await expect(page.locator(".activity")).toHaveAttribute(
    "data-exploring",
    "false",
  );
  await page.mouse.move(500, 385);
  await page.mouse.move(400, 385);
  expect(await growing(page).count()).toBe(0);
  await expect(page.locator(".range-chip")).toHaveCSS("opacity", "1");
  await page.mouse.move(4, 4);
  await expect(page.locator(".activity")).toHaveAttribute(
    "data-exploring",
    "false",
  );
  await still(page);
});

test("a day in the week strip can be chosen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await toRange(page);
  const first = page.locator(".range-week button").first();
  const count = await first.locator("b").textContent();
  await first.click();
  await expect(first).toHaveAttribute("data-on");
  await expect(page.locator(".range-read strong")).toHaveText(count!);
});

test("reduced motion shows the finished range, also when it changes live", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".range-total")).not.toHaveText("0");
  await expect(growing(page)).toHaveCount(0);
  await still(page);
  await page.reload();
  await toRange(page);
  await expect(growing(page)).toHaveCount(0);
  await still(page);
});

test("the finished range needs no JavaScript and never widens the page", async ({
  browser,
  baseURL,
}) => {
  for (const width of [1280, 390, 320]) {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width, height: 700 },
    });
    await context.route("**/api/visitors", (r) =>
      r.fulfill({ json: { total: 45 } }),
    );
    const page = await context.newPage();
    await page.goto(baseURL!);
    await expect(page.locator(".range-total")).not.toHaveText("0");
    await expect(page.locator(".range-cat")).toBeVisible();
    await expect(page.locator(".range-flag svg")).toBeVisible();
    await expect(growing(page)).toHaveCount(0);
    await still(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await context.close();
  }
});

test("the week being read catches the light, its days in the lake", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await toRange(page);
  const glowing = page.locator(".range-rock.wide g[data-on]");
  await expect(glowing).toHaveCount(0);
  const range = page.getByRole("slider");
  await range.press("Home");
  await range.press("ArrowRight");
  await expect(glowing).toHaveAttribute("data-week", "1");
  // The strip below holds that week, and its days add up to it.
  const counts = await page.locator(".range-week b").allTextContents();
  const sum = counts.reduce((n, c) => n + Number(c.replaceAll(",", "")), 0);
  await expect(page.locator(".range-read small")).toContainText(
    sum.toLocaleString("en-US") + " that week",
  );
  await range.press("Escape");
  await expect(glowing).toHaveCount(0);
});

test("reduced motion holds the sky still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await toRange(page);
  await expect(page.locator(".range-clouds i")).toHaveCSS(
    "animation-name",
    "none",
  );
});

test("every week with work has a mountain that can be seen", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // The reflection is a copy, so its colours must not depend on where it sits.
  const fill = await page
    .locator(".range-rock.wide .rk6")
    .first()
    .evaluate((el) => getComputedStyle(el).fill);
  expect(fill).toBe("rgb(255, 255, 255)");
  const empty = await page
    .locator(".range-rock.wide g[data-week]:not(:has(path))")
    .count();
  await page.locator(".range").focus();
  let zero = 0;
  await page.keyboard.press("Home");
  const weeks = await page.locator(".range-rock.wide g[data-week]").count();
  for (let i = 0; i < weeks; i++) {
    if ((await page.locator(".range-chip b").textContent()) === "0") zero++;
    await page.keyboard.press("ArrowRight");
  }
  expect(empty).toBe(zero);
});
