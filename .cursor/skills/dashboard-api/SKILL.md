---
name: dashboard-api
description: Change Fastify routes, bearer auth, or the React dashboard. Use when editing apps/api, apps/dashboard, packages/protocol API schemas, config tab, monitor view, or control routes.
---

# Dashboard and API

Read `docs/spec.md` before changing routes or UI.

## API

- Fastify in `apps/api`. Shared Zod 4 schemas in `packages/protocol`.
- Bearer auth on every route except health.
- Bind locally first (`API_HOST=127.0.0.1`).
- Routes: status, inventory, quotes, edge, open round, events, start/stop, paper/live, cap, timeout, confirm top-up/withdrawal, resume, config CRUD, manual swap only while stopped.
- Never return the seed or bearer key. Public THOR address and balances are allowed.

## Dashboard

- React + Vite in `apps/dashboard`. Talks only to the API.
- Auth paste screen once per session.
- Monitor: quotes, edge, inventory, open round, token-count PnL, halt state, public address.
- Controls from the spec, plus a config tab for strategy numbers.
- Config saves to SQLite immediately. In-flight swap changes wait until fill or refund.

## Verify

After UI changes, exercise auth, paper start/stop, config save, and halt/kill event display in the browser.
