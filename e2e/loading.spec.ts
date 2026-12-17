import { test, expect } from "@playwright/test";

test("loading state is visible before a delayed Gateway response", async ({
  page,
}) => {
  await page.route(
    "http://127.0.0.1:8081/api/public/dashboard-message",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    },
  );

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("status")).toContainText(
    "Loading dashboard message",
  );
});
