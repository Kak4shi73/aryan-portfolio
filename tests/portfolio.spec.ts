import { test, expect } from "@playwright/test";
test("personal details and stack work together", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Off the clock").click();
  await expect(page.getByText(/Naruto/)).toBeVisible();
  await page.getByRole("button", { name: "Clerk", exact: true }).click();
  await expect(page.locator(".explain")).toContainText(
    "sign-in and user accounts",
  );
  await page.getByRole("link", { name: "Back to top" }).click();
  await expect(page.getByRole("heading", { name: "Aryan" })).toBeInViewport();
});
test("calendar tracks dates, counter skips reloads and narrow page fits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 660 });
  const visit = page.waitForResponse((r) => r.url().endsWith("/api/visitors"));
  await page.goto("/");
  const { total } = await (await visit).json();
  const grid = page.getByRole("slider", { name: "Daily GitHub contributions" });
  await grid.press("Home");
  await expect(grid).toHaveAttribute("aria-valuenow", "1");
  const read = page.locator(".range-read");
  const previous = await read.textContent();
  await grid.press("ArrowRight");
  await expect.poll(() => read.textContent()).not.toBe(previous);
  await expect(page.locator(".range-cat")).toBeVisible();
  await grid.press("Escape");
  await expect(read).toContainText("Latest seven days");
  await grid.press("Home");
  await grid.press("ArrowRight");
  await expect(grid).toHaveAttribute("aria-valuenow", "8");
  await expect(page.getByText(/IST$/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const counter = page.getByText(/^[\d,]+ visitors?$/);
  // A first visit reads one short until the counter is in view and blinks.
  await counter.scrollIntoViewIfNeeded();
  await expect(counter).toHaveText(
    new RegExp(`^${total.toLocaleString("en-US")}\\s`),
  );
  const first = await counter.innerText();
  const response = page.waitForResponse((r) =>
    r.url().endsWith("/api/visitors"),
  );
  await page.reload();
  expect((await response).request().method()).toBe("GET");
  await expect(counter).toHaveText(first);
});
