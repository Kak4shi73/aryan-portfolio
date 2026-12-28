import { test, expect } from "@playwright/test";
test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);
test("a jump to the end leaves nothing hidden on the way back", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  await page.evaluate(() =>
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  await expect(page.locator(".range-total")).toHaveText(/^[1-9][\d,]*$/);
  await expect(page.locator(".product-mark")).toBeVisible();
  for (const heading of await page.locator(".portfolio h2").all())
    await expect(heading).toHaveCSS("opacity", "1");
});
test("the page never grows sideways while its parts are waiting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 660 });
  await page.goto("/");
  await expect(page.locator(".range-total")).toHaveText("0");
  for (let y = 0; y < 3000; y += 300) {
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  }
});
test("the introduction is on the page before any script runs", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Aryan" }),
  ).toBeVisible();
  const pane = page.locator(".pane");
  await expect(pane.getByText(/New Delhi/)).toBeVisible();
  await pane.getByText("Off the clock").click();
  await expect(pane.getByText(/Naruto/)).toBeVisible();
  await context.close();
});
