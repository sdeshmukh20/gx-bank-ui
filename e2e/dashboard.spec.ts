import { test, expect } from "@playwright/test";

const gatewayUrl = "http://127.0.0.1:8081";

const corsHeaders = {
  "Access-Control-Allow-Origin": "http://localhost:5173",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "X-Request-ID,Content-Type",
  "Access-Control-Expose-Headers": "X-Request-ID",
};

test("anonymous public dashboard loads exact message through Gateway", async ({
  page,
}) => {
  await page.route(
    `${gatewayUrl}/api/public/dashboard-message`,
    async (route) => {
      if (route.request().method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          ...corsHeaders,
          "X-Request-ID": "playwright-dashboard-request",
        },
        body: JSON.stringify({ dashboardMessage: "Hello, this is GX Bank" }),
      });
    },
  );

  const gatewayRequests: string[] = [];
  page.on("request", (request) => gatewayRequests.push(request.url()));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Hello, this is GX Bank",
  );

  const publicRequests = gatewayRequests.filter((url) =>
    url.includes("/api/public/dashboard-message"),
  );
  expect(publicRequests.length).toBeGreaterThan(0);
  expect(publicRequests.every((url) => url.startsWith(gatewayUrl))).toBe(true);
  expect(gatewayRequests.some((url) => url.includes(":8081"))).toBe(true);
  expect(gatewayRequests.some((url) => url.includes(":8080"))).toBe(false);
});

test("unavailable upstream state is explicit", async ({ page }) => {
  await page.route(
    `${gatewayUrl}/api/public/dashboard-message`,
    async (route) => {
      if (route.request().method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: corsHeaders, body: "" });
        return;
      }
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        headers: { ...corsHeaders, "X-Request-ID": "playwright-503-request" },
        body: JSON.stringify({ message: "unavailable" }),
      });
    },
  );

  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "GX Bank service unavailable",
  );
  await expect(
    page.getByText("Support request ID: playwright-503-request"),
  ).toBeVisible();
});
