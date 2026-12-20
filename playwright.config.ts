import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  use: {
    baseURL: "http://localhost:5174",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command:
      "VITE_GATEWAY_BASE_URL=http://127.0.0.1:8081 VITE_KEYCLOAK_ISSUER=http://localhost:8180/realms/gxbank VITE_KEYCLOAK_CLIENT_ID=gxweb VITE_POST_LOGIN_REDIRECT_URI=http://localhost:5173/ VITE_POST_LOGOUT_REDIRECT_URI=http://localhost:5173/ npm run dev -- --host localhost --port 5174",
    url: "http://localhost:5174",
    reuseExistingServer: false,
  },
});
