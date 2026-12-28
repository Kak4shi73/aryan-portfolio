import { test, expect, type Page } from "@playwright/test";

const last = ".education h2";
const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => +getComputedStyle(el).opacity);
const scrollTo = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((el) => el.getBoundingClientRect().top - innerHeight * 0.7)
    .then((y) => page.mouse.wheel(0, y));

test.beforeEach(async ({ context }) => {
  await context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  );
});

test("the name is never fully transparent and the opening ends by 1.15s", async ({
  page,
}) => {
  // Hold every animation on its first frame.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.head) return;
      observer.disconnect();
      const hold = document.createElement("style");
      hold.textContent = "* { animation-play-state: paused !important }";
      document.head.append(hold);
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  const opening = await page.evaluate(() => {
    const list = [
      ...document.querySelectorAll(
        ".intro h1, .intro p, .flash path, .logo .ink, .logo .dot",
      ),
    ].flatMap((el) => el.getAnimations());
    return {
      count: list.length,
      end: Math.max(
        ...list.map((a) => Number(a.effect!.getComputedTiming().endTime)),
      ),
      opacity: +getComputedStyle(document.querySelector("h1")!).opacity,
    };
  });
  expect(opening.count).toBe(10);
  expect(opening.end).toBeLessThanOrEqual(1150);
  expect(opening.opacity).toBeGreaterThan(0);
});

test("a heading below the screen rises once, and the footer signs itself", async ({
  page,
}) => {
  await page.goto("/");
  await expect.poll(() => opacity(page, last)).toBe(0);
  await expect(page.locator("footer .signature")).toHaveAttribute(
    "data-ink",
    "wait",
  );
  await page.mouse.move(600, 500);
  await scrollTo(page, last);
  await expect.poll(() => opacity(page, last)).toBe(1);
  await expect(page.locator(last)).not.toHaveAttribute("style", /transform/);
  await scrollTo(page, "footer .signature");
  await expect(page.locator("footer .signature")).toHaveAttribute(
    "data-ink",
    "sign",
  );
  await page.mouse.wheel(0, -9000);
  await page.waitForTimeout(200);
  expect(await opacity(page, last)).toBe(1);
});

test("focus, printing and a live change to reduced motion show everything", async ({
  page,
}) => {
  await page.goto("/");
  await expect.poll(() => opacity(page, "footer h2")).toBe(0);
  await page
    .locator("footer a")
    .first()
    .evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
  expect(await opacity(page, "footer h2")).toBe(1);
  expect(await opacity(page, last)).toBe(0);
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  expect(await opacity(page, last)).toBe(1);

  await page.goto("/?again");
  await expect.poll(() => opacity(page, last)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => opacity(page, last)).toBe(1);
  await expect(page.locator("footer .signature")).not.toHaveAttribute(
    "data-ink",
  );
});

test("without JavaScript every heading, line and signature is there", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const heading of await page.locator("h2").all())
    await expect(heading).toHaveCSS("opacity", "1");
  await expect(page.locator("footer .signature .ink").first()).toHaveCSS(
    "stroke-dasharray",
    "none",
  );
  await context.close();
});

test("pause turns into play and back, even when pressed twice quickly", async ({
  page,
}) => {
  await page.goto("/");
  const icon = page.locator(".switch path");
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  const bars = await icon.getAttribute("d");
  await pause.click();
  await expect(icon).toHaveAttribute("d", /^M6 4L/);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await pause.click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(icon).toHaveAttribute("d", /^M6\.5 4\.5L7\.5 4\.5L/);
  expect(bars).toMatch(/^M6\.5 4\.5/);
});

test("only the digit that changed hops when a point is scored", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await page.clock.pauseAt(
    new Date(await page.evaluate(() => Date.now() + 1000)),
  );
  await page.keyboard.press("Space");
  await expect(page.locator(".digit[data-new]")).toHaveCount(0);
  await page.clock.runFor(1590);
  await page.keyboard.press("Space");
  await page.clock.runFor(850);
  await expect(page.locator(".digit[data-new]")).toHaveText("1");
});

test("phone: nothing scrolls sideways and header targets are 40px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".leave")).toBeVisible();
  for (const target of await page.locator("nav a, nav button").all()) {
    const box = (await target.boundingBox())!;
    expect(Math.round(Math.min(box.width, box.height))).toBeGreaterThanOrEqual(
      40,
    );
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
