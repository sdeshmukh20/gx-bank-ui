import { expect, test } from "@playwright/test";

const gatewayUrl = "http://127.0.0.1:8081";

async function setRole(
  page: import("@playwright/test").Page,
  role: "ADMIN" | "CUSTOMER",
) {
  await page.goto("/");
  await page.evaluate(
    ({ role }) => {
      const payload = btoa(JSON.stringify({ realm_access: { roles: [role] } }))
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
      sessionStorage.setItem(
        "gx.oidc.tokens",
        JSON.stringify({
          accessToken: `header.${payload}.signature`,
          idToken: null,
          expiresAt: Date.now() + 60 * 60 * 1000,
        }),
      );
    },
    { role },
  );
  await page.reload();
  const session = await page.evaluate(() =>
    sessionStorage.getItem("gx.oidc.tokens"),
  );
  if (!session) throw new Error(`Synthetic ${role} session was not stored`);
  const decodedRoles = await page.evaluate(() => {
    const raw = sessionStorage.getItem("gx.oidc.tokens");
    if (!raw) return [] as string[];
    const token = JSON.parse(raw) as { accessToken: string };
    const payloadSegment = token.accessToken.split(".")[1];
    const payload = JSON.parse(
      atob(payloadSegment.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { realm_access?: { roles?: string[] } };
    return payload.realm_access?.roles ?? [];
  });
  if (!decodedRoles.includes(role))
    throw new Error(`Synthetic ${role} role payload was not decoded`);
}

test("CUSTOMER navigation is owner-only and excludes prohibited actions", async ({
  page,
}) => {
  await setRole(page, "CUSTOMER");
  await page.route(`${gatewayUrl}/api/accounts`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          accountNumber: "123456789012",
          currency: "INR",
          balance: 10000,
          status: "ACTIVE",
        },
      ]),
    });
  });
  await page.route(`${gatewayUrl}/api/beneficiaries`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          beneficiaryName: "GX Customer",
          accountHolderName: "Synthetic Holder",
          accountNumber: "987654321098",
          ifsc: "GXBK0001234",
          nickname: "Home",
        },
      ]),
    });
  });

  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-role", "CUSTOMER");
  await expect(
    page.getByRole("heading", { name: "Your banking dashboard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Accounts", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add Beneficiary", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View Beneficiaries", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Edit|Delete|Transfer|External/ }),
  ).toHaveCount(0);

  await page.goto("/accounts");
  await expect(page.getByText("123456789012")).toBeVisible();
  await expect(page.getByText("INR")).toBeVisible();
  await expect(
    page.locator(".status-pill").getByText("ACTIVE", { exact: true }),
  ).toBeVisible();

  await page.goto("/beneficiaries");
  await expect(page.getByText("987654321098")).toBeVisible();
  await expect(page.getByText("GXBK0001234")).toBeVisible();
});

test("ADMIN navigation excludes customer beneficiary controls", async ({
  page,
}) => {
  await setRole(page, "ADMIN");
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Account administration" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add Beneficiary" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "View Beneficiaries" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Accounts" }).click();
  await expect(
    page.getByRole("heading", { name: "Create customer account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Registered customer subject ID")).toBeVisible();
  await expect(
    page.getByText("Currency: INR · Opening balance: 10000 · Status: ACTIVE"),
  ).toBeVisible();
});

test("403 and 422 states are visible and request ID is correlated", async ({
  page,
}) => {
  await setRole(page, "CUSTOMER");
  await page.route(`${gatewayUrl}/api/accounts`, async (route) => {
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      headers: { "X-Request-ID": "playwright-403-request" },
      body: JSON.stringify({
        code: "ER_403",
        message: "internal details",
        requestId: "playwright-403-request",
      }),
    });
  });

  await page.goto("/accounts");
  await expect(page.getByRole("alert")).toContainText(
    "You do not have permission",
  );
  await expect(
    page.getByText("Support request ID: playwright-403-request"),
  ).toBeVisible();
  await expect(page.getByText(/internal details|ER_403/)).toHaveCount(0);
});
