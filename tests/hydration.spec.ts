import { test, expect } from "@playwright/test";
test.beforeEach(({ context }) =>
  context.route("**/api/visitors", (route) =>
    route.fulfill({ json: { total: 24 } }),
  ),
);
// Safari shortens September to "Sept" and Node to "Sep". When the two reach the
// same element React throws the server's page away, so imitate Safari here.
test("the calendar survives a browser with its own month names", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const format = Intl.DateTimeFormat.prototype.formatToParts;
    Object.defineProperty(Intl.DateTimeFormat.prototype, "format", {
      get(this: Intl.DateTimeFormat) {
        return (date: Date) =>
          format
            .call(this, date)
            .map((part) => part.value)
            .join("")
            .replace("Sep", "Sept");
      },
    });
  });
  await page.goto("/");
  await expect(page.getByText(/IST$/)).toBeVisible();
  expect(errors).toEqual([]);
});
