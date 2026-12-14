# gx-bank-ui Developer Guidelines

## Technology

- TypeScript.
- Node.js 20.11.1.
- npm 10.2.4.
- React 18 POC and Vite.
- Browser-only application.
- Nginx static serving for deployment.

## Project Structure

```text
src/
├── api/generated/
├── components/
├── pages/
├── hooks/
├── services/
├── styles/
├── App.tsx
└── main.tsx

scripts/
public/
package.json
vite.config.ts
.env.example
```

## Coding Style

- Functional components and hooks.
- PascalCase components; camelCase variables/functions.
- Strict TypeScript types for API, component, and application state.
- API calls belong in `api/` or `services/`, not UI components.
- Keep CSS modular and responsive.
- Avoid inline styles for repeated layout.
- Use meaningful loading, unavailable, and error states.

## OpenAPI SDK

- Resolve exact `com.gx:gx-lib-api-account:1.0.0`.
- Extract `openapi/gx-api-account.yaml`.
- Generate TypeScript-Axios files into `src/api/generated/`.
- Do not commit generated SDK files.
- Do not manually duplicate generated request/response models.
- Fail the build when contract generation or compilation fails.

## Correlation and Logging

- Create or reuse `X-Request-ID` before every API call.
- Send `X-Request-ID` to `gx-gateway`.
- Use `user-id=anonymous` until authentication exists.
- Store request IDs only in memory unless user support needs a diagnostic value.
- Never log bearer tokens, cookies, secrets, or personal data.

Structured frontend event:

```json
{
  "timestamp": "2026-12-14T00:00:00Z",
  "level": "INFO",
  "service": "gx-bank-ui",
  "request-id": "uuid",
  "user-id": "anonymous",
  "component": "DashboardApi",
  "event": "dashboard_message_loaded",
  "status": 200,
  "duration-ms": 42,
  "message": "Dashboard message loaded"
}
```

- `ERROR`: API failure, SDK mismatch, unhandled React error.
- `WARN`: retry, timeout, stale contract, degraded service.
- `INFO`: page load, API success, SDK contract version loaded.
- `DEBUG`: request timing and API state only in development.
- `TRACE`: browser protocol detail only when explicitly enabled.

## Testing

- Vitest/Testing Library for components.
- Playwright for public route integration.
- Verify exact message text, loading state, and unavailable-service state.
- Run `npm run build` and `npm run test:e2e` before commit.
