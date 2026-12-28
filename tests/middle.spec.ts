import { test, expect, type Page } from "@playwright/test";
import { portfolio as p } from "../content/portfolio";
import { tools } from "../content/tools";
const open = async (page: Page) => {
  await page
    .context()
    .route("**/api/visitors", (route) =>
      route.fulfill({ json: { total: 24 } }),
    );
  await page.goto("/");
};
const ready = (page: Page) =>
  expect(page.locator(".toolbox")).toHaveAttribute("data-ready", "");
const key = (page: Page, name: string) =>
  page.locator(".plate").getByRole("button", { name, exact: true });
/** How far a cap has travelled from rest, in pixels. */
const travel = (page: Page, tool: string) =>
  page
    .locator(`.key[data-tool="${tool}"] .cap`)
    .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42);
type PressFrame = {
  time: number;
  y: number;
  wall: number;
  shadow: number;
  hitbox: number;
};
/** Clicks inside the page at set times and notes the fold on every frame. */
const record = (page: Page, clicks: [number, string][]) =>
  page.evaluate(
    (clicks) =>
      new Promise<number[]>((resolve) => {
        const seen: number[] = [];
        const queue = [...clicks];
        const start = performance.now();
        const frame = () => {
          const time = performance.now() - start;
          while (queue.length && queue[0][0] <= time)
            document.querySelector<HTMLElement>(queue.shift()![1])!.click();
          seen.push(
            document.querySelector(".fold")!.getBoundingClientRect().height,
          );
          if (time < 1500) requestAnimationFrame(frame);
          else resolve(seen);
        };
        requestAnimationFrame(frame);
      }),
    clicks,
  );

test("every technology has a key, and the screen says what it is for", async ({
  page,
}) => {
  await open(page);
  await ready(page);
  await expect(page.locator(".plate .key")).toHaveCount(
    Object.keys(tools).length,
  );
  await expect(page.locator(".key[aria-pressed=true]")).toHaveCount(1);
  for (const [name, words] of Object.values(tools).slice(0, 5)) {
    await key(page, name).click();
    await expect(key(page, name)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".screen-name")).toHaveText(name);
    await expect(page.locator(".explain")).toHaveText(words);
    await expect(page.locator(".said")).toHaveText(`${name}. ${words}`);
  }
});
test("the physical keyboard presses keys, and leaves shortcuts alone", async ({
  page,
}) => {
  await open(page);
  await ready(page);
  await page.locator(".plate").scrollIntoViewIfNeeded();
  await expect(page.locator(".toolbox")).toHaveAttribute("data-live", "");
  await page.keyboard.down("q");
  await expect.poll(() => travel(page, "nodedotjs")).toBeGreaterThan(3);
  await expect(page.locator(".screen-name")).toHaveText("Node.js");
  await page.keyboard.up("q");
  await expect
    .poll(async () => Math.abs(await travel(page, "nodedotjs")))
    .toBeLessThan(1);
  for (const combination of ["Control+a", "Meta+s", "Space", "ArrowDown"])
    await page.keyboard.press(combination);
  await expect(page.locator(".screen-name")).toHaveText("Node.js");
});
for (const [width, far] of [
  [1280, 13],
  [320, 7],
])
  test(`a quick tap at ${width} goes well down and is held to be seen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await ready(page);
    await page.locator(".plate").scrollIntoViewIfNeeded();
    // The wave that greets the board has to be over.
    await page.waitForTimeout(1800);
    const seen = await page.evaluate(
      () =>
        new Promise<PressFrame[]>((resolve) => {
          const button = document.querySelector<HTMLElement>(
            '.key[data-tool="python"]',
          )!;
          const cap = button.querySelector(".cap")!;
          const top = button.querySelector(".top")!;
          const slot = button.querySelector(".slot")!;
          const shade = button.querySelector(".shade")!;
          const seen: PressFrame[] = [];
          // Enter or Space: a press and release with nothing held.
          button.click();
          const start = performance.now();
          const frame = () => {
            const time = performance.now() - start;
            seen.push({
              time,
              y: new DOMMatrix(getComputedStyle(cap).transform).m42,
              wall:
                Math.min(
                  cap.getBoundingClientRect().bottom,
                  slot.getBoundingClientRect().bottom,
                ) - top.getBoundingClientRect().bottom,
              shadow: new DOMMatrix(getComputedStyle(shade).transform).m22,
              hitbox: button.getBoundingClientRect().bottom,
            });
            if (time < 600) requestAnimationFrame(frame);
            else resolve(seen);
          };
          requestAnimationFrame(frame);
        }),
    );
    const bottom = seen.reduce((low, frame) => (frame.y > low.y ? frame : low));
    const rest = seen.at(-1)!;
    expect(bottom.y).toBeGreaterThan(far);
    expect(bottom.wall).toBeGreaterThan(0);
    expect(bottom.wall).toBeLessThan(rest.wall * 0.6);
    expect(bottom.shadow).toBeLessThan(0.4);
    expect(rest.shadow).toBeCloseTo(1, 1);
    expect(new Set(seen.map(({ hitbox }) => hitbox)).size).toBe(1);
    // Down until the first frame that shows it leaving, whatever the frame rate.
    const low = seen.findIndex(({ y }) => y > bottom.y * 0.85);
    const left = seen.findIndex(({ y }, i) => i > low && y <= bottom.y * 0.85);
    expect(seen[left].time - seen[low].time).toBeGreaterThan(85);
    // Back up, past rest only a little, and then at rest.
    expect(Math.min(...seen.map(({ y }) => y))).toBeGreaterThan(-bottom.y / 5);
    expect(Math.abs(rest.y)).toBeLessThan(0.5);
  });
test("one tab stop, and arrows walk the keys", async ({ page }) => {
  await open(page);
  await ready(page);
  await expect(page.locator(".plate .key[tabindex='0']")).toHaveCount(1);
  await key(page, "React").focus();
  await page.keyboard.press("ArrowRight");
  await expect(key(page, "Next.js")).toBeFocused();
  await expect(page.locator(".screen-name")).toHaveText("Next.js");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".plate .key:focus")).toHaveAttribute(
    "data-family",
    "backend",
  );
  await page.keyboard.press("Home");
  await expect(key(page, "TypeScript")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(key(page, "TypeScript")).toHaveAttribute("aria-pressed", "true");
});
test("a family chip picks out its keys, and the dial steps on", async ({
  page,
}) => {
  await open(page);
  await ready(page);
  const chip = page.getByRole("button", { name: "Motion", exact: true }).last();
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".explain")).toHaveText(
    "GSAP, Motion, Remotion, WebGL",
  );
  await expect(page.locator('.key[data-tool="react"] .cap')).toHaveCSS(
    "--mark",
    "rgb(88, 99, 117)",
  );
  await expect(page.locator('.key[data-tool="gsap"] .cap')).not.toHaveCSS(
    "--mark",
    "rgb(88, 99, 117)",
  );
  // Hovering another family looks past the pinned one, then returns to it.
  const marks = (tool: string) =>
    page.locator(`.key[data-tool="${tool}"] .cap`);
  await page.getByRole("button", { name: "Backend", exact: true }).hover();
  await expect(marks("supabase")).not.toHaveCSS("--mark", "rgb(88, 99, 117)");
  await expect(marks("gsap")).toHaveCSS("--mark", "rgb(88, 99, 117)");
  await page.mouse.move(0, 0);
  await expect(marks("gsap")).not.toHaveCSS("--mark", "rgb(88, 99, 117)");
  await expect(marks("supabase")).toHaveCSS("--mark", "rgb(88, 99, 117)");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Next technology" }).click();
  await expect(page.locator(".screen-name")).toHaveText("Next.js");
});
for (const width of [320, 390, 431, 520, 601, 820, 1280])
  test(`choosing a tool never moves the page at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await ready(page);
    const heights = new Set<number>();
    for (const [name] of Object.values(tools)) {
      await key(page, name).click();
      heights.add(
        await page
          .locator(".tools")
          .evaluate((e) => (e as HTMLElement).offsetHeight),
      );
    }
    expect(heights.size).toBe(1);
    // Only this section: the rest of the page has its own checks.
    const edge = await page
      .locator(".toolbox")
      .evaluate((e) =>
        Math.max(
          ...[...e.querySelectorAll(".case, .key, .families button")].map(
            (x) => x.getBoundingClientRect().right,
          ),
        ),
      );
    expect(edge).toBeLessThanOrEqual(width);
    const size = await key(page, "Git").boundingBox();
    expect(Math.min(size!.width, size!.height)).toBeGreaterThan(40);
  });
test("Off the clock opens, closes and turns around halfway", async ({
  page,
}) => {
  await open(page);
  await ready(page);
  const details = page.locator("details");
  const path = await record(page, [
    [0, "summary"],
    [130, "summary"],
    [230, "summary"],
  ]);
  const top = Math.max(...path);
  // Closing starts from the height it had reached, and so does opening again.
  const low = Math.min(...path.slice(path.findIndex((h) => h > top * 0.3)));
  expect(low).toBeGreaterThan(0);
  expect(low).toBeLessThan(top * 0.9);
  expect(path.at(-1)).toBeCloseTo(top, 0);
  await expect(page.getByText(/Naruto/)).toBeVisible();
  await expect(page.locator(".fold")).not.toHaveAttribute("style", /height/);
  await page.locator("summary").press("Enter");
  await expect(details).toHaveAttribute("data-state", "closed");
  await expect(details).not.toHaveAttribute("open");
  // What find in page does.
  await details.evaluate((e: HTMLDetailsElement) => (e.open = true));
  await expect(details).toHaveAttribute("data-state", "open");
  await page.locator("summary").click();
  await expect(details).not.toHaveAttribute("open");
});
test("reduced motion shows the end at once, also when it changes midway", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await ready(page);
  const now = await page.evaluate(async () => {
    document.querySelector<HTMLElement>("summary")!.click();
    document.querySelector<HTMLElement>('[data-tool="supabase"]')!.click();
    await new Promise(requestAnimationFrame);
    return {
      fold: document.querySelector(".fold")!.getBoundingClientRect().height,
      typed: document.querySelector(".typed")!.textContent,
      moved: [...document.querySelectorAll<HTMLElement>(".cap")].filter(
        (cap) => cap.style.transform,
      ).length,
    };
  });
  expect(now.fold).toBeGreaterThan(40);
  expect(now.typed).toBe(tools.supabase[1]);
  expect(now.moved).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("summary").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("details")).not.toHaveAttribute("open");
  await expect(page.locator(".fold")).not.toHaveAttribute("style", /height/);
});
const scenes = (page: Page) =>
  page
    .locator(".screen-stage .scene")
    .evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.scene));
/** How many changes the stage makes to itself in half a second. */
const stirring = (page: Page) =>
  page.locator(".screen-stage").evaluate(
    (stage) =>
      new Promise<number>((resolve) => {
        let changes = 0;
        const watch = new MutationObserver((list) => (changes += list.length));
        watch.observe(stage, {
          subtree: true,
          attributes: true,
          childList: true,
          characterData: true,
        });
        setTimeout(() => {
          watch.disconnect();
          resolve(changes);
        }, 500);
      }),
  );

test("every key puts its own scene on the screen, one at a time", async ({
  page,
}) => {
  const faults: string[] = [];
  page.on("pageerror", (error) => faults.push(error.message));
  await open(page);
  await ready(page);
  await page.locator(".screen").scrollIntoViewIfNeeded();
  for (const [tool, [name]] of Object.entries(tools)) {
    await key(page, name).click();
    await expect.poll(() => scenes(page)).toEqual([tool]);
  }
  // Swept faster than a change can finish, never more than two are there.
  const most = await page.evaluate(async () => {
    const keys = [...document.querySelectorAll<HTMLElement>(".plate .key")];
    let most = 0;
    for (let i = 0; i < keys.length; i++) {
      keys[(i * 7) % keys.length].click();
      await new Promise((done) => setTimeout(done, 30));
      most = Math.max(most, document.querySelectorAll(".scene").length);
    }
    return most;
  });
  expect(most).toBeLessThanOrEqual(2);
  await expect.poll(async () => (await scenes(page)).length).toBe(1);
  expect(faults).toEqual([]);
});
test("one scene is gone before the next can be read over it", async ({
  page,
}) => {
  await open(page);
  await ready(page);
  await page.locator(".screen").scrollIntoViewIfNeeded();
  await key(page, "TypeScript").click();
  await page.waitForTimeout(600);
  // On every frame of a change, the fainter of the two scenes stays faint.
  const both = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        document
          .querySelector<HTMLElement>('[data-tool="javascript"]')!
          .click();
        const start = performance.now();
        let worst = 0;
        const frame = () => {
          const seen = [
            ...document.querySelectorAll<HTMLElement>(".scene"),
          ].map((scene) => Number(scene.style.opacity || 1));
          if (seen.length > 1) worst = Math.max(worst, Math.min(...seen));
          if (performance.now() - start < 600) requestAnimationFrame(frame);
          else resolve(worst);
        };
        requestAnimationFrame(frame);
      }),
  );
  expect(both).toBeLessThan(0.25);
});
test("a scene runs only while it can be seen", async ({ page }) => {
  await open(page);
  await ready(page);
  await page.locator(".screen").scrollIntoViewIfNeeded();
  await key(page, "GSAP").click();
  expect(await stirring(page)).toBeGreaterThan(5);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => stirring(page)).toBe(0);
});
test("with motion reduced the scene is a composed still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await ready(page);
  await page.locator(".screen").scrollIntoViewIfNeeded();
  await key(page, "Hermes Agent").click();
  await expect(page.locator(".hm-ready")).toContainText("Deployed");
  expect(await scenes(page)).toEqual(["hermesagent"]);
  expect(await stirring(page)).toBe(0);
});
test("works without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await open(page);
  await page.getByText(p.off).click();
  await expect(page.getByText(/Naruto/)).toBeVisible();
  await expect(page.locator(".plus")).toHaveCSS("rotate", "45deg");
  await expect(page.locator(".explain")).toHaveText(tools.react[1]);
  await expect(page.locator(".toolbox .dial")).toBeHidden();
  await expect(page.locator(".toolbox .roster")).toContainText(
    tools.dodopayments[0],
  );
  await page.close();
});
