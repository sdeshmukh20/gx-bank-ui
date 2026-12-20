import { test, expect } from "@playwright/test";

const issuer = "http://localhost:8180/realms/gxbank";

test("desktop login starts approved PKCE authorization", async ({ page }) => {
  let authorizationUrl = "";
  await page.route(
    `${issuer}/protocol/openid-connect/auth?**`,
    async (route) => {
      authorizationUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>GX Login</title>",
      });
    },
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect.poll(() => authorizationUrl).not.toBe("");

  const url = new URL(authorizationUrl);
  expect(url.searchParams.get("client_id")).toBe("gxweb");
  expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:5173/");
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  expect(url.searchParams.get("prompt")).toBe("login");
  expect(url.searchParams.get("max_age")).toBe("0");
});

test("registration starts Keycloak registration continuation", async ({
  page,
}) => {
  let registrationUrl = "";
  await page.route(
    `${issuer}/protocol/openid-connect/registrations?**`,
    async (route) => {
      registrationUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>GX Register</title>",
      });
    },
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Register" }).click();
  await expect.poll(() => registrationUrl).not.toBe("");

  const url = new URL(registrationUrl);
  expect(url.searchParams.get("client_id")).toBe("gxweb");
  expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:5173/");
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("prompt")).toBe("login");
  expect(url.searchParams.get("max_age")).toBe("0");
});

test("identity error is sanitized and unknown route is explicit", async ({
  page,
}) => {
  await page.goto(
    "/?error=access_denied&error_description=server-secret-details",
  );
  await expect(
    page.getByText("Identity sign-in could not be completed.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/server-secret-details/)).toHaveCount(0);

  await page.goto("/unknown");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
});

test("mobile dashboard has no horizontal layout overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
