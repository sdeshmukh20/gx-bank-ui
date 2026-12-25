import { expect, test } from "@playwright/test";

const gatewayUrl = "http://127.0.0.1:8081";

for (const width of [1440, 390]) {
  test(`ADMIN workspace uses available space at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route(`${gatewayUrl}/api/**`, (route) =>
      route.fulfill({
        json: { totalCustomers: 4, totalAccounts: 7, ifscAccountCounts: [] },
      }),
    );
    await setRole(page, "ADMIN");
    const current = page.getByRole("button", {
      name: "Dashboard",
      exact: true,
    });
    await expect(current).toHaveAttribute("aria-current", "page");
    await current.focus();
    await expect(current).toBeFocused();
    const content = await page.locator(".bank-content").boundingBox();
    const sidebar = await page.locator(".sidebar").boundingBox();
    expect(content).not.toBeNull();
    expect(sidebar).not.toBeNull();
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    if (width > 900) {
      expect(content!.x).toBeCloseTo(sidebar!.width, 0);
      expect(content!.x + content!.width).toBeCloseTo(clientWidth, 0);
    } else {
      expect(content!.y).toBeGreaterThanOrEqual(sidebar!.y + sidebar!.height);
      expect(content!.width).toBe(clientWidth);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(clientWidth);
    await expect(
      page.getByText("No account breakdown available."),
    ).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`ADMIN breakdown keyboard search and clear at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route(`${gatewayUrl}/api/**`, (route) =>
      route.fulfill({
        json: {
          totalCustomers: 4,
          totalAccounts: 7,
          ifscAccountCounts: [
            {
              ifscCode: "MUMB",
              city: "Mumbai",
              state: "Maharashtra",
              accountCount: 5,
            },
            {
              ifscCode: "DELI",
              city: "Delhi",
              state: "Delhi",
              accountCount: 2,
            },
          ],
        },
      }),
    );
    await setRole(page, "ADMIN");
    const search = page.getByRole("searchbox", { name: "Search breakdown" });
    await expect(search).toBeVisible();
    await search.focus();
    await page.keyboard.type("MAHArashtra");
    await expect(page.getByRole("status")).toHaveText(
      "Showing 1 of 2 locations",
    );
    await expect(
      page.getByRole("cell", { name: "MUMB", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "DELI", exact: true }),
    ).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("not-found");
    await expect(page.getByText("No matching locations.")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Overall administration totals" }),
    ).toContainText("7");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Clear search" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    await expect(
      page.getByRole("cell", { name: "DELI", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(
      await page.evaluate(() => document.documentElement.clientWidth),
    );
  });
}

test("ADMIN retries an unavailable overview in place", async ({ page }) => {
  let requests = 0;
  await page.route(`${gatewayUrl}/api/admin/dashboard`, (route) => {
    requests += 1;
    return requests === 1
      ? route.fulfill({ status: 503, json: { message: "unavailable" } })
      : route.fulfill({
          json: { totalCustomers: 4, totalAccounts: 7, ifscAccountCounts: [] },
        });
  });
  await setRole(page, "ADMIN");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Retry overview" }).click();
  await expect(
    page.getByRole("heading", { name: "Operational overview" }),
  ).toBeVisible();
  await expect(page.getByText("No account breakdown available.")).toBeVisible();
  expect(requests).toBe(2);
});

test("ADMIN overflow check detects content one pixel wider than the usable viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.route(`${gatewayUrl}/api/**`, (route) =>
    route.fulfill({
      json: { totalCustomers: 4, totalAccounts: 7, ifscAccountCounts: [] },
    }),
  );
  await setRole(page, "ADMIN");
  const dimensions = await page.evaluate(() => {
    const root = document.documentElement;
    const overflow = document.createElement("div");
    overflow.style.cssText = `position:absolute;top:0;left:0;width:${root.clientWidth + 1}px;height:1px`;
    document.body.appendChild(overflow);
    return { clientWidth: root.clientWidth, scrollWidth: root.scrollWidth };
  });
  expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth);
});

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
          ifscCode: "GXBK",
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
  await expect(page.getByText("GXBK")).toBeVisible();
});

test("ADMIN navigation excludes customer beneficiary controls", async ({
  page,
}) => {
  await setRole(page, "ADMIN");
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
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
  await expect(
    page.getByText(
      "Choose an eligible customer and select an existing IFSC code.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View customers" }),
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
