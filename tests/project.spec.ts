import { test, expect } from "@playwright/test";

for (const width of [320, 1280]) {
  test(
    "the project stays compact and readable without scripts at " + width,
    async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled: false,
        viewport: { width, height: 720 },
      });
      const page = await context.newPage();
      await page.goto("/");
      const link = page.getByRole("link", { name: /BypassWriter/ });
      await expect(link).toHaveAttribute("href", "https://bypasswriter.com");
      await expect(link).toContainText("sole developer");
      const box = (await link.boundingBox())!;
      expect(box.height).toBeLessThanOrEqual(96);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.width).toBeLessThan(400);
      await expect(page.locator(".wf-picture")).toBeVisible();
      await expect(page.locator(".workflow button:visible")).toHaveCount(0);
      await context.close();
    },
  );
}
