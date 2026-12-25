import { expect, test, type Page } from "@playwright/test";

const account = {
  accountNumber: "123456789012",
  ifscCode: "MUMB",
  currency: "INR",
  balance: 10000,
  status: "ACTIVE",
  customerSubjectId: "customer-1",
};

async function signIn(page: Page, role: "ADMIN" | "CUSTOMER") {
  await page.addInitScript((role) => {
    const payload = btoa(JSON.stringify({ realm_access: { roles: [role] } }));
    sessionStorage.setItem(
      "gx.oidc.tokens",
      JSON.stringify({
        accessToken: `header.${payload}.signature`,
        idToken: null,
        expiresAt: Date.now() + 3600000,
      }),
    );
  }, role);
}

test("customer account cards show their own account number and IFSC", async ({
  page,
}) => {
  await signIn(page, "CUSTOMER");
  await page.route("**/api/accounts", (route) =>
    route.fulfill({ json: [account] }),
  );
  await page.goto("/accounts");

  const card = page
    .locator(".account-card")
    .filter({ hasText: account.accountNumber });
  await expect(
    card.getByText(account.accountNumber, { exact: true }),
  ).toBeVisible();
  await expect(card.getByText("IFSC code", { exact: true })).toBeVisible();
  await expect(card.getByText("MUMB", { exact: true })).toBeVisible();
});

test("admin customer details show IFSC in each account row", async ({
  page,
}) => {
  await signIn(page, "ADMIN");
  await page.route("**/api/admin/customers/customer-1", (route) =>
    route.fulfill({
      json: {
        subjectId: "customer-1",
        username: "synthetic-customer",
        enabled: true,
        locked: false,
        accounts: [account],
      },
    }),
  );
  await page.route("**/api/admin/ifsc-codes", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/customers/customer-1");

  await expect(
    page.locator("thead th").filter({ hasText: /^IFSC code$/ }),
  ).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: account.accountNumber });
  await expect(
    row.getByRole("cell", { name: "MUMB", exact: true }),
  ).toBeVisible();
});
