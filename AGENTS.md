# Agent notes

This repo is the v1 THORChain `THOR.RUNE` ↔ secured `XMR-XMR` inventory-cycle bot. Read [docs/spec.md](docs/spec.md) before changing behavior.

## Layout

- `apps/api` — Fastify, bearer auth, in-process bot loop, SQLite
- `apps/dashboard` — React + Vite; talks only to the API
- `packages/protocol` — Zod 4 schemas shared by API and UI
- `packages/thorchain` — THORNode quotes, pool/mimir/halt, fees, balances, `MsgDeposit`
- `packages/venues` — Binance public marks
- `packages/strategy` — pure edge, skew, size, close, flatten, kill, min-out
- `packages/engine-paper` / `packages/engine-live` — same rules, different fill/sign path

## Style

Plain TypeScript. Small pure functions, explicit pipes, immutable data. No Effect or fp-ts. Side effects stay in adapters: THORChain, Binance, SQLite, clock.

## Safety

- Never log, persist in events, or return `THOR_MNEMONIC` or `API_BEARER_KEY`.
- Dashboard may show the public THOR address and balances only.
- Default mode is paper. Live signing stays disarmed until the operator arms it.
- Agents may not touch signing or live mode without reading `.cursor/skills/live-engine/SKILL.md`.
- Do not add limit swaps, Rujira trading, XMR L1 sends, withdrawals, or Railway deploy in v1.

## Skills

- THORChain quotes/swaps: `.cursor/skills/thorchain-quotes-swaps/SKILL.md`
- Paper/live engine: `.cursor/skills/paper-live-engine/SKILL.md`
- Dashboard/API: `.cursor/skills/dashboard-api/SKILL.md`
- Live signing: `.cursor/skills/live-engine/SKILL.md`

## Commands

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm dev:api
pnpm dev:dashboard
```
