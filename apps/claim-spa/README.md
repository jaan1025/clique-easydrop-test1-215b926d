# Claim SPA

TanStack Start SPA port of the EVM claim flow in `apps/claim`.

Run `pnpm --filter claim-spa dev` for development, `pnpm --filter claim-spa build` to build, and `pnpm --filter claim-spa preview` to preview. Static files are emitted to `dist/client`.

The app keeps the existing `NEXT_PUBLIC_*` environment names. Vite embeds public values at build time; server-only values are not exposed. Configure deployment values before building.

Next server middleware, blocking endpoints, automatic maintenance and restriction redirects, and analytics/instrumentation are not included. The hosting layer is responsible for blocking and redirects, and must serve the SPA fallback for application routes.
