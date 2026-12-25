# THORChain XMR inventory-cycle bot

v1 cycles native `THOR.RUNE` and secured `XMR-XMR` on THORChain. See [docs/spec.md](docs/spec.md).

Mainnet XMR is still unlisted. Default mode is paper. Live signing stays disarmed until a live XMR quote exists and the operator arms it.

## Setup

```bash
pnpm install
cp .env.example .env
pnpm test
pnpm typecheck
```

API: `pnpm dev:api`  
Dashboard: `pnpm dev:dashboard`

Node 22+, pnpm workspaces.
