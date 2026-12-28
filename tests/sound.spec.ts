import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import ts from "typescript";
import { tools } from "../content/tools";

type Heard = { made: number; starts: number; buzzes: number[] };
declare global {
  interface Window {
    __heard: Heard;
  }
}
/* What one stroke starts: one shaped burst down, one up. */
const DOWN = 1;
const UP = 1;
const STROKE = DOWN + UP;
const NOTCH = 1;

const faults: string[] = [];
test.beforeEach(async ({ context, page }) => {
  faults.length = 0;
  await context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 45 } }),
  );
  // Count every context made and every live sound started.
  await context.addInitScript(() => {
    const heard: Heard = { made: 0, starts: 0, buzzes: [] };
    window.__heard = heard;
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        heard.made++;
      }
    };
    for (const node of [OscillatorNode, AudioBufferSourceNode]) {
      const start = node.prototype.start as (...at: number[]) => void;
      node.prototype.start = function (
        this: AudioScheduledSourceNode,
        ...at: number[]
      ) {
        if (!(this.context instanceof OfflineAudioContext)) heard.starts++;
        start.apply(this, at);
      };
    }
    navigator.vibrate = (pattern) => {
      heard.buzzes.push(Number(pattern));
      return true;
    };
  });
  watchFaults(page);
});
test.afterEach(() => expect(faults).toEqual([]));

function watchFaults(page: Page) {
  page.on("pageerror", (error) => faults.push(error.message));
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" || /AudioContext|vibrate/.test(text))
      faults.push(text);
  });
}
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator(".toolbox")).toHaveAttribute("data-ready", "");
  await page.locator(".plate").scrollIntoViewIfNeeded();
  await expect(page.locator(".toolbox")).toHaveAttribute("data-live", "");
};
const heard = (page: Page) => page.evaluate(() => window.__heard);
const starts = async (page: Page) => (await heard(page)).starts;
const key = (page: Page, name: string) =>
  page.locator(".plate").getByRole("button", { name, exact: true });
const dial = (page: Page) =>
  page.getByRole("button", { name: "Next technology" });
const mute = (page: Page) =>
  page.getByRole("button", { name: "Sound", exact: true });

test("the board is silent until somebody presses something", async ({
  page,
}) => {
  await open(page);
  // The wave, hovering keys and chips, then left alone until it types by itself.
  await key(page, "Python").hover();
  await page.getByRole("button", { name: "Backend", exact: true }).hover();
  await page.mouse.move(0, 0);
  await expect(page.locator(".screen-name")).toHaveText("React");
  await expect(page.locator(".screen-name")).not.toHaveText("React", {
    timeout: 15000,
  });
  expect(await heard(page)).toEqual({ made: 0, starts: 0, buzzes: [] });
});

test("a key sounds on the way down and again on the way up", async ({
  page,
}) => {
  await open(page);
  await key(page, "Git").hover();
  await page.mouse.down();
  await expect.poll(() => starts(page)).toBe(DOWN);
  await page.mouse.up();
  await expect.poll(() => starts(page)).toBe(STROKE);
  await page.keyboard.down("q");
  await expect.poll(() => starts(page)).toBe(STROKE + DOWN);
  await page.keyboard.up("q");
  await expect.poll(() => starts(page)).toBe(2 * STROKE);
  await key(page, "Python").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => starts(page)).toBe(3 * STROKE);
  // Held down, Enter still presses once.
  for (let i = 0; i < 6; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await page.waitForTimeout(100);
  expect(await starts(page)).toBe(4 * STROKE);
  // Walking the keys with the arrows presses nothing.
  await page.keyboard.press("ArrowRight");
  expect(await heard(page)).toMatchObject({ made: 1, starts: 4 * STROKE });
});

test("the knob clicks round in notches, and is felt", async ({ page }) => {
  await open(page);
  const name = page.locator(".screen-name");
  const knob = page.locator(".knob");
  await dial(page).click();
  await expect(name).toHaveText("Next.js");
  await expect.poll(() => starts(page)).toBe(NOTCH);
  await expect(knob).toHaveAttribute("style", /rotate: 30deg/);
  await page.keyboard.press("ArrowRight");
  await expect(name).toHaveText("Tailwind CSS");
  await expect(knob).toHaveAttribute("style", /rotate: 60deg/);
  await page.keyboard.press("ArrowDown");
  await expect(name).toHaveText("Next.js");
  await expect(knob).toHaveAttribute("style", /rotate: 30deg/);

  const top = await page.evaluate(() => scrollY);
  await dial(page).hover();
  await page.mouse.wheel(0, 120);
  await expect(name).toHaveText("Tailwind CSS");
  expect(await page.evaluate(() => scrollY)).toBe(top);

  // A quarter turn by hand: three notches.
  await page.waitForTimeout(100);
  const box = (await dial(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y - 30);
  await page.mouse.down();
  for (let angle = -90; angle <= 0; angle += 5) {
    const radians = (angle * Math.PI) / 180;
    await page.mouse.move(
      x + 30 * Math.cos(radians),
      y + 30 * Math.sin(radians),
    );
    await page.waitForTimeout(20);
  }
  await page.mouse.up();
  await expect(knob).toHaveAttribute("style", /rotate: 150deg/);
  expect(await heard(page)).toMatchObject({
    made: 1,
    starts: 7 * NOTCH,
    buzzes: Array(7).fill(6),
  });
});

test("muted stays muted, for keys, knob and the next visit", async ({
  page,
}) => {
  await open(page);
  await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
  await mute(page).click();
  await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
  await key(page, "Git").click();
  await page.keyboard.press("q");
  await dial(page).click();
  expect(await heard(page)).toEqual({ made: 0, starts: 0, buzzes: [] });
  await page.reload();
  await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
  await key(page, "Git").click();
  expect(await heard(page)).toMatchObject({ made: 0, starts: 0 });
  await mute(page).click();
  await expect(mute(page)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => starts(page)).toBe(STROKE);
});

test("the switch still works where storage is refused", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
  });
  await open(page);
  await mute(page).click();
  await expect(mute(page)).toHaveAttribute("aria-pressed", "false");
  await key(page, "Git").click();
  expect(await starts(page)).toBe(0);
});

for (const width of [320, 390])
  test(`on a phone at ${width}, a tap sounds and a swipe does not`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width, height: 700 },
      hasTouch: true,
      isMobile: true,
    });
    await context.route("**/api/visitors", (route) =>
      route.fulfill({ json: { total: 45 } }),
    );
    await context.addInitScript(() => {
      window.__heard = { made: 0, starts: 0, buzzes: [] };
      const start = AudioBufferSourceNode.prototype.start;
      const tone = OscillatorNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...at) {
        window.__heard.starts++;
        start.apply(this, at);
      };
      OscillatorNode.prototype.start = function (...at) {
        window.__heard.starts++;
        tone.apply(this, at);
      };
    });
    const page = await context.newPage();
    watchFaults(page);
    await open(page);
    // The very first tap of a visit is heard.
    await key(page, "Python").tap();
    await expect.poll(() => starts(page)).toBe(STROKE);
    await key(page, "CSS").tap();
    await expect.poll(() => starts(page)).toBe(2 * STROKE);

    // A second thumb landing before the first has left: both are heard.
    const session = await context.newCDPSession(page);
    const thumb = async (name: string, id: number) => {
      const at = (await key(page, name).boundingBox())!;
      return { id, x: at.x + at.width / 2, y: at.y + at.height / 2 };
    };
    const [left, right] = [await thumb("CSS", 1), await thumb("Git", 2)];
    for (const [type, touchPoints] of [
      ["touchStart", [left]],
      ["touchStart", [left, right]],
      ["touchEnd", [right]],
      ["touchEnd", []],
    ] as const)
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: [...touchPoints],
      });
    await expect.poll(() => starts(page)).toBe(4 * STROKE);

    const box = (await key(page, "Git").boundingBox())!;
    const top = await page.evaluate(() => scrollY);
    await session.send("Input.synthesizeScrollGesture", {
      x: Math.round(box.x + box.width / 2),
      y: Math.round(box.y + box.height / 2),
      yDistance: -200,
      speed: 1200,
      gestureSourceType: "touch",
    });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
    await page.waitForTimeout(150);
    expect(await starts(page)).toBe(4 * STROKE);

    // The switch is on the screen, clear of the mark and the name.
    const toggle = (await mute(page).boundingBox())!;
    const screen = (await page.locator(".screen").boundingBox())!;
    expect(toggle.x).toBeGreaterThan(screen.x);
    expect(toggle.x + toggle.width).toBeLessThan(screen.x + screen.width);
    for (const other of [".screen .glyph", ".screen-family"]) {
      const at = (await page.locator(other).boundingBox())!;
      expect(
        toggle.x >= at.x + at.width || toggle.x + toggle.width <= at.x,
      ).toBe(true);
    }
    for (const [name] of Object.values(tools)) {
      await key(page, name).dispatchEvent("click");
      // Measured together: the page may still be settling from the swipe.
      const gap = await page.evaluate(
        () =>
          document.querySelector(".screen-name")!.getBoundingClientRect().top -
          document.querySelector(".mute")!.getBoundingClientRect().bottom,
      );
      expect(gap).toBeGreaterThanOrEqual(-0.5);
    }
    await context.close();
  });

test("the sounds are dense, over at once and never clip", async ({ page }) => {
  await open(page);
  const code = ts.transpileModule(
    readFileSync("components/portfolio/tools-sound.ts", "utf8"),
    { compilerOptions: { module: 99, target: 9 } },
  ).outputText;
  const measured = await page.evaluate(async (code) => {
    const url = URL.createObjectURL(
      new Blob([code], { type: "text/javascript" }),
    );
    const { strike, master } = await import(/* webpackIgnore: true */ url);
    const rate = 48000;
    async function render(hits: [string, number, object?][], seconds: number) {
      const ctx = new OfflineAudioContext(1, rate * seconds, rate);
      const out = master(ctx);
      for (const [sound, at, shape] of hits) strike(ctx, out, sound, at, shape);
      return (await ctx.startRendering()).getChannelData(0);
    }
    function measure(data: Float32Array) {
      let peak = 0;
      let last = 0;
      data.forEach((value, i) => {
        peak = Math.max(peak, Math.abs(value));
        if (Math.abs(value) > 0.002) last = i;
      });
      // When it has fallen 40 dB under its loudest, in 2 ms windows.
      const levels: number[] = [];
      for (let i = 0; i + 96 <= data.length; i += 48) {
        let sum = 0;
        for (let j = i; j < i + 96; j++) sum += data[j] * data[j];
        levels.push(Math.sqrt(sum / 96));
      }
      const loud = Math.max(...levels);
      // Windows start every millisecond.
      const over = levels.findLastIndex((level) => level > loud / 100) + 2;
      // Where the energy is, by correlating with each frequency in turn.
      let total = 0;
      let weighted = 0;
      const power: [number, number][] = [];
      for (let f = 20; f <= 12000; f += 20) {
        let re = 0;
        let im = 0;
        for (let i = 0; i <= last; i++) {
          const turn = (2 * Math.PI * f * i) / rate;
          re += data[i] * Math.cos(turn);
          im += data[i] * Math.sin(turn);
        }
        const at = re * re + im * im;
        power.push([f, at]);
        total += at;
        weighted += f * at;
      }
      const share = (from: number, to: number) =>
        power.reduce((sum, [f, p]) => sum + (f >= from && f < to ? p : 0), 0) /
        total;
      return {
        peak,
        ms: (last / rate) * 1000,
        over,
        centre: weighted / total,
        boom: share(0, 180),
        body: share(250, 900),
        clack: share(2400, 8000),
      };
    }
    const one = async (sound: string, shape?: object) =>
      measure(await render([[sound, 0, shape]], 0.3));
    const pile = (count: number, gap: number) =>
      Array.from(
        { length: count },
        (_, i) => ["down", i * gap] as [string, number],
      );
    const takes = [];
    for (let variant = 0; variant < 6; variant++)
      takes.push(await one("down", { variant }));
    return {
      down: await one("down"),
      takes,
      wide: await one("down", { pitch: 0.78, level: 1.09 }),
      up: await one("up"),
      on: await one("detent", { pitch: 1.12 }),
      back: await one("detent", { pitch: 0.88 }),
      // Faster than anyone types, then thirty keys in the same instant.
      typing: measure(await render(pile(40, 0.03), 1.6)).peak,
      mash: measure(await render(pile(30, 0), 0.3)).peak,
    };
  }, code);
  console.log(JSON.stringify(measured));
  const { down, takes, wide, up, on, back, typing, mash } = measured;
  // A thock: most of it low in the middle, a little clack on top, no boom and
  // nothing left ringing.
  for (const take of takes) {
    expect(take.body).toBeGreaterThan(0.5);
    expect(take.boom).toBeLessThan(0.1);
    expect(take.clack).toBeGreaterThan(0.01);
    expect(take.over).toBeLessThan(35);
    // Low, and the same weight from one press to the next.
    expect(take.centre).toBeLessThan(700);
    expect(Math.abs(take.centre - takes[0].centre)).toBeLessThan(120);
  }
  expect(wide.centre).toBeLessThan(down.centre);
  expect(up.centre).toBeGreaterThan(down.centre);
  expect(up.peak).toBeLessThan(down.peak / 2);
  expect(on.centre).toBeGreaterThan(back.centre);
  // The knob's tick sits where small speakers still play it.
  expect(on.boom).toBeLessThan(0.02);
  expect(on.peak).toBeLessThan(down.peak);
  for (const sound of [down, wide, up, on, back]) {
    expect(sound.peak).toBeGreaterThan(0.1);
    expect(sound.peak).toBeLessThan(0.75);
    expect(sound.ms).toBeLessThan(60);
  }
  expect(on.ms).toBeLessThan(30);
  expect(typing).toBeLessThan(0.9);
  expect(mash).toBeLessThan(0.9);
});
