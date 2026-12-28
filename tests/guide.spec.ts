import { expect, test, type Page } from "@playwright/test";
import { lines, type LineId } from "../content/guide";

test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);

const guide = (page: Page) =>
  page.getByRole("region", { name: "Aryan, your guide" });
const button = (page: Page, name: string) =>
  guide(page).getByRole("button", { name, exact: true });
/** The line as a screen reader gets it: whole, and once. */
const says = (page: Page, line: LineId, timeout = 12000) =>
  expect(guide(page).locator("[aria-live]")).toHaveText(lines[line].text, {
    timeout,
  });
const silent = (page: Page) =>
  expect(guide(page).locator("[aria-live]")).toHaveText("", { timeout: 15000 });
const key = (page: Page, tool: string) =>
  page.locator(`.toolbox .key[data-tool="${tool}"]`);

/** Once the cloud has grown: retrying on a moving button scrolls the page. */
async function answer(page: Page, name: "Yes" | "No") {
  await page
    .locator(".neel-puff")
    .evaluate((el) =>
      Promise.all(el.getAnimations().map(({ finished }) => finished)),
    );
  await button(page, name).click();
}

/** A visitor who said yes earlier, already at a section. */
async function onTour(page: Page, selector: string) {
  await page.addInitScript(() => sessionStorage.setItem("neel-answer", "yes"));
  await page.goto("/");
  await page.locator(selector).evaluate((el) => {
    document.documentElement.style.scrollBehavior = "auto";
    el.scrollIntoView({ block: "center" });
  });
}
/** His feet, in the window. */
const feet = (page: Page) =>
  page.locator(".neel-body").evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.bottom };
  });

test("he asks, a yes starts the tour, and the answer outlives a reload", async ({
  page,
}) => {
  await page.goto("/");
  await says(page, "hello");
  await answer(page, "Yes");
  await says(page, "yes");
  await says(page, "hero", 15000);
  await page.reload();
  await says(page, "hero");
  await expect(button(page, "Yes")).toHaveCount(0);
});

test("his open question leaves every key free", async ({ page }) => {
  await page.goto("/");
  await says(page, "hello");
  await page.locator(".toolbox").evaluate((el) => {
    document.documentElement.style.scrollBehavior = "auto";
    el.scrollIntoView({ block: "center" });
  });
  await silent(page);
  await says(page, "hello");
  await expect(button(page, "Yes")).toBeVisible();
  const covered = await page.locator(".toolbox .key").evaluateAll(
    (keys) =>
      keys.filter((el) => {
        const box = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return top?.closest(".neel");
      }).length,
  );
  expect(covered).toBe(0);
});

test("a no keeps him quiet until he is called", async ({ page }) => {
  await page.goto("/");
  await says(page, "hello");
  await answer(page, "No");
  await says(page, "no");
  await silent(page);
  await key(page, "react").click();
  await page.waitForTimeout(2200);
  await silent(page);
  await button(page, "Ask for a tour").click();
  await says(page, "hello");
});

for (const [width, height] of [
  [1280, 800],
  [390, 844],
])
  test(`corner to corner over the caps at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await onTour(page, ".toolbox");
    await says(page, "stack");
    await key(page, "typescript").click();
    await says(page, "typescript");
    await page.evaluate(() => {
      const steps: string[] = [];
      Object.assign(window, { steps });
      document.addEventListener("guide:step", (event) =>
        steps.push((event as CustomEvent).detail.tool),
      );
    });
    await key(page, "hermesagent").click();
    await expect(key(page, "hermesagent")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await says(page, "hermesagent", 6000);
    // He begins to talk on the last steps, and ends up standing on the key.
    const cap = (await key(page, "hermesagent").boundingBox())!;
    await expect
      .poll(async () => {
        const { x, y } = await feet(page);
        return (
          x > cap.x &&
          x < cap.x + cap.width &&
          y > cap.y &&
          y < cap.y + cap.height
        );
      })
      .toBe(true);
    // He came on foot: over other keys, and onto the last one.
    const steps = () =>
      page.evaluate(() => (window as unknown as { steps: string[] }).steps);
    await expect.poll(steps).toContain("hermesagent");
    expect(new Set(await steps()).size).toBeGreaterThan(5);

    // Change keys during a climb, after leaving the original row.
    const start = await feet(page);
    await key(page, "typescript").click();
    await expect
      .poll(async () => (await feet(page)).y)
      .toBeLessThan(start.y - 5);
    await page.locator(".neel-body").evaluate((node) => {
      const body = node as HTMLElement;
      const read = () => {
        const { m41, m42 } = new DOMMatrixReadOnly(body.style.transform);
        return [m41, m42];
      };
      const trace = { largest: 0, frame: 0 };
      let [x, y] = read();
      const sample = () => {
        const [nextX, nextY] = read();
        trace.largest = Math.max(
          trace.largest,
          Math.hypot(nextX - x, nextY - y),
        );
        [x, y] = [nextX, nextY];
        trace.frame = requestAnimationFrame(sample);
      };
      trace.frame = requestAnimationFrame(sample);
      Object.assign(window, { guideTrace: trace });
    });
    await key(page, "python").click();
    await expect(key(page, "python")).toHaveAttribute("aria-pressed", "true");
    await says(page, "python");
    await expect
      .poll(async () => {
        const top = (await key(page, "python").locator(".top").boundingBox())!;
        const { x, y } = await feet(page);
        return (
          x > top.x &&
          x < top.x + top.width &&
          Math.abs(y - (top.y + 0.84 * top.height)) < 3
        );
      })
      .toBe(true);
    const largestFrame = await page.evaluate(() => {
      const trace = (
        window as unknown as {
          guideTrace: { largest: number; frame: number };
        }
      ).guideTrace;
      cancelAnimationFrame(trace.frame);
      return trace.largest;
    });
    expect(largestFrame).toBeLessThan(24);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });

test("the GitHub key and the GitHub section have their own lines", async ({
  page,
}) => {
  await onTour(page, ".activity");
  await says(page, "github");
  await key(page, "github").click();
  await says(page, "github-key");
});

test("of five quick taps only the last is explained", async ({ page }) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    new MutationObserver(() => {
      const text = document.querySelector(".neel [aria-live]")!.textContent;
      if (text) heard.push(text);
    }).observe(document.querySelector(".neel [aria-live]")!, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  for (const tool of ["css", "git", "webgl", "python", "supabase"])
    await key(page, tool).click();
  await says(page, "supabase");
  expect(
    await page.evaluate(() => (window as unknown as { heard: string[] }).heard),
  ).toEqual([lines.supabase.text]);
});

test("a cloud closes where it was, not where he goes next", async ({
  page,
}) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await key(page, "typescript").click();
  await says(page, "typescript");
  await page.waitForTimeout(1500);
  const moved = await page.evaluate(async () => {
    const cloud = document.querySelector<HTMLElement>(".neel-cloud")!;
    const place = () => {
      const { x, y } = cloud.getBoundingClientRect();
      return [x, y];
    };
    const [x, y] = place();
    document
      .querySelector<HTMLElement>('.toolbox .key[data-tool="hermesagent"]')!
      .click();
    let most = 0;
    for (let i = 0; i < 30 && cloud.isConnected; i++) {
      await new Promise(requestAnimationFrame);
      const now = place();
      if (cloud.isConnected)
        most = Math.max(most, Math.hypot(now[0] - x, now[1] - y));
    }
    return most;
  });
  expect(moved).toBeLessThan(2);
});

test("unsure, he asks once and takes no for an answer", async ({ page }) => {
  await onTour(page, ".education ol");
  await says(page, "education");
  const heading = page.getByRole("heading", { name: "Education" });
  await heading.click();
  await says(page, "unsure");
  await answer(page, "No");
  await says(page, "sorry");
  await silent(page);
  await heading.click();
  await page.waitForTimeout(2200);
  await silent(page);
  await page.getByText("B.Sc. in Mathematics").click();
  await says(page, "education-bsc");
});

test("scrolling away ends the line and he stays behind", async ({ page }) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(guide(page).locator("[aria-live]")).not.toHaveText(
    lines.stack.text,
    { timeout: 1000 },
  );
  await says(page, "hero");
});

test("skip, mute, hide and back, all from the keyboard", async ({ page }) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await button(page, "Mute").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Unmute")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Skip this line")).toBeFocused();
  await page.keyboard.press("Enter");
  await silent(page);
  await key(page, "react").focus();
  await page.keyboard.press("Enter");
  await says(page, "react");
  await expect(key(page, "react")).toBeFocused();
  await page.keyboard.press("Escape");
  await silent(page);
  await button(page, "Hide the guide").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Bring the guide back")).toBeFocused();
  await page.reload();
  await expect(button(page, "Bring the guide back")).toBeVisible();
  await button(page, "Bring the guide back").click();
  await says(page, "back");
});

test("playing the mountain game sends him quiet", async ({ page }) => {
  await onTour(page, ".hero");
  await says(page, "hero");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await silent(page);
  await expect(page.getByText(/^Score/)).toBeVisible();
});

test("the page under him keeps every click", async ({ page }) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  // He is standing on this one.
  await key(page, "claudecode").click();
  await expect(key(page, "claudecode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".screen-name")).toHaveText("Claude Code");
  await page
    .getByRole("button", { name: "Motion", exact: true })
    .last()
    .click();
  await says(page, "family-motion");
});

test("with motion reduced he does not walk", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  );
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await key(page, "typescript").click();
  await says(page, "typescript");
  await key(page, "hermesagent").click();
  await says(page, "hermesagent", 1000);
  const cap = (await key(page, "hermesagent").boundingBox())!;
  const at = await feet(page);
  expect(Math.abs(at.x - (cap.x + cap.width / 2))).toBeLessThan(cap.width / 2);
  await page.close();
});

test("he comes back when the browser drops his picture", async ({ page }) => {
  await onTour(page, ".toolbox");
  await says(page, "stack");
  await page
    .locator(".neel canvas")
    .evaluate((el: HTMLCanvasElement) =>
      el
        .getContext("webgl2")!
        .getExtension("WEBGL_lose_context")!
        .loseContext(),
    );
  await silent(page);
  await says(page, "stack");
  expect(
    await page
      .locator(".neel canvas")
      .evaluate((el: HTMLCanvasElement) =>
        el.getContext("webgl2")!.isContextLost(),
      ),
  ).toBe(false);
  await key(page, "react").click();
  await says(page, "react");
});

test("without scripts there is no trace of him", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("/");
  await expect(page.locator(".neel")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Aryan" })).toBeVisible();
  await page.close();
});

test("without WebGL2 the page is as it was", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind === "webgl2" ? null : real.call(this, kind, ...rest);
    } as typeof real;
  });
  await page.goto("/");
  await page.waitForTimeout(4500);
  await expect(guide(page).getByRole("button")).toHaveCount(0);
});
