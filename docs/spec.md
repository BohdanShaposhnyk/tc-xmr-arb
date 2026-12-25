# THORChain XMR / RUNE inventory-cycle bot

Status: agreed spec  
Date: 2026-12-26

This document is the v1 design for a THORChain-only bot that cycles native `THOR.RUNE` and secured `XMR-XMR` to grow both token counts.

## Goal

Grow both bags. Example success: `2 XMR + 1000 RUNE` becomes `2.5 XMR + 1250 RUNE`. Token counts are the PnL unit. USD value is secondary.

Both assets are valued equally. The target mix is 50/50 by fair-value marks. The bot may start from an uneven mix after the manual seed buy. It does not force a 50/50 rebalance without edge.

Out of v1:

- Perpetual hedge
- CEX inventory or CEX-DEX restocks
- Other DEX execution
- Resting limit swaps (`=<`)
- Rujira trading
- XMR L1 sends
- Withdrawals from the bot

## Current launch facts

As of 2026-12-26, mainnet XMR is not live:

- `ENABLEMONOVAULTKEYGEN` is enabled
- Churning is paused (`HALTCHURNING`)
- `HALTSCANNERXMR` and `HALTXMRCHAIN` are set
- No `XMR.XMR` pool is listed
- No launch date

Binance has no XMR spot, deposits, or withdrawals. `XMRUSDT` USD-M perpetual is still listed. `RUNEUSDT` spot is listed.

Boone expected a soft launch, thin liquidity, and bugs. A per-coin XMR swap fee around 50 bps was discussed. Secured-asset swaps already have `SECUREDASSETSLIPMINBPS` of 10. Native `MsgDeposit` fee is about `0.02 RUNE`, read live from `/thorchain/network` as `native_tx_fee_rune`.

Stagenet public URLs are in transition. Stagenet XMR depth was reported as 0. Paper plumbing can use other live pools until an XMR quote exists.

## Inventory and custody

- Trade only `THOR.RUNE` ↔ `XMR-XMR`.
- Destination for secured-asset output is the bot’s THORChain address.
- The user buys the first secured XMR manually, for example on swap.thorchain.org, and may pay launch dislocation.
- Seed / mnemonic lives in env. The dashboard may show the public THORChain address and balances. It never shows the seed or API secrets.
- The bot never withdraws.
- Live arm requires both `THOR.RUNE` and `XMR-XMR`, plus a 1 RUNE gas reserve.
- Keep the gas reserve outside the 15% inventory floor. Skip a swap if free RUNE would fall through that reserve.
- One API/bot process per wallet. A second live process on the same address is refused.

### Snapshots

Snapshot starting RUNE and XMR counts:

- when live is armed, after the manual seed buy
- after a confirmed top-up or withdrawal

Top-up or withdrawal is allowed only when no round is open and no swap is in flight. If balances change outside a known fill or refund, pause new entries and show the delta. The user confirms top-up or withdrawal on the UI, then both bags are resnapshotted to current balances. An unconfirmed mismatch trips the kill switch. A mid-round external transfer stays a mismatch until the round is closed or flattened.

After a confirmed resnapshot:

- the 15% floor uses the new starting counts
- closed-round kill uses the latest confirmed snapshot
- session token-count PnL vs the original arm snapshot stays on the dashboard

## Fair value and timing

Fair RUNE-per-XMR = Binance `XMRUSDT` `indexPrice` / Binance spot `RUNEUSDT` last.

- `GET https://fapi.binance.com/fapi/v1/premiumIndex?symbol=XMRUSDT`
- `GET https://data-api.binance.vision/api/v3/ticker/price?symbol=RUNEUSDT`

No Binance API keys. If either mark is missing, skip trading.

Polling:

- THORChain: each new block (~6s)
- Binance marks: every 2 seconds

Skip trading if a Binance mark is older than 10 seconds, or if the THORChain quote is not from the latest block.

Quote both directions from THORNode `/thorchain/quote/swap`. Do not cache quotes. Quote endpoints are rate-limited to about 1 request per second per IP.

## Strategy

One open round at a time. A new burst waits until the current round closes, times out, or is flattened.

### Entry

Open a trade only when the live quote’s executable net edge vs fair value is at least **50 bps after fee, slip, and gas**. A 100 bps gross gap may still be a scratch after two swap fees on a thin pool.

Hunt short low-liquidity dislocation bursts. External arbers are expected to settle many of them.

### Close

A normal close unwinds the open clip: swap back the amount needed to restore the pre-round bag counts, as far as inventory and the reverse quote allow. Surplus stays in the received asset.

Close when the reverse quote meets the inventory-aware target vs the entry fill, after costs. Do not wait for a perfect return to fair value.

Skew is each bag’s value share vs 50/50, using the same Binance fair-value marks:

| Band | Skew vs 50/50 | Close target |
| --- | --- | --- |
| Balanced | within 10 points | ≥ 40 bps net |
| Moderate | 10–25 points off | ≥ 15 bps net |
| Heavy | more than 25 points off | scratch after costs |

Scratch means after fees and slip. Never close at a pre-fee zero that still loses tokens.

### Timeout flatten

Default window: **2 hours**, settable.

After timeout, flatten toward 50/50 value, even at a small token loss. This is not required to restore the exact pre-round counts.

Default max flatten loss: **25 bps** of the clip, settable in the 20–30 bps band. If the flatten would lose more than the cap, skip it, keep the round open, and alert. The user can wait or flatten with a manual swap.

### Sizing

```
size = min(
  live cap,
  available inventory,
  size whose quoted slip stays inside the edge budget,
  ~40–50% of the quoted gap
)
```

- Minimum clip: **$30**
- Live cap default: **$100** on first arm
- UI may set any cap from $30 up to the current book
- No clean-round-trip gate on cap raises
- Dashboard shows whether a clean live round-trip has happened, and warns if the cap is raised before that
- Paper uses the same cap so paper clips match live
- Later working clips on a ~$1000 book are expected around $30–200, still limited by the sizing formula

No ML or historically fitted optimizer in v1.

### Halt

If XMR trading, signing, or the pool is halted or paused, open nothing and do not force a close through a broken route.

If the bot was running before the halt, auto-resume when the chain is healthy again. An already-open round then continues under the same close, timeout, and flatten rules.

A manual stop, kill switch, 3-refund pause, or stuck-swap pause still needs a UI resume.

## Execution

v1 uses market swaps (`=`) with a min-out. Limit swaps (`=<`) are out of v1.

- Force `/1/1` on every swap. Do not use default advanced-queue streaming.
- Min-out is the smallest output that still clears the current rule: 50 bps net on entry, or the inventory-aware close target. Do not set min-out equal to the full quote.
- No affiliate address or affiliate bps.
- Destination is the bot THOR address.
- Native coins refund to the originator.
- One signed deposit at a time.
- A refund is a no-fill: wait for the next block and requote.
- After 3 refunds in a row, pause new entries and alert until UI resume.
- If a broadcast swap has no fill or refund after 20 blocks (~2 minutes), pause new entries and alert. Do not send a second swap on top of it.

Signing: CosmJS `MsgDeposit` for native RUNE and secured `XMR-XMR`.

Manual dashboard swaps are allowed only while the bot is stopped. Same quote, fee, halt, and min-out checks as the bot. No withdraw. No arbitrary memo field.

## Risk and kill switch

Ignore mid-round skew. An open clip is supposed to shrink one bag.

Stop new entries if any of these happen:

- a closed round leaves either bag below its pre-round count by more than the allowed flatten loss
- live balances do not match expected balances after a fill, unless the user confirms a top-up or withdrawal
- a timeout flatten would exceed the max-loss cap
- either bag would fall through 15% of its latest confirmed starting count

A kill stops new entries and alerts. It does not auto-flatten the open round. The user flattens or stops from the UI.

Native tx fees and swap costs count against the RUNE bag in closed-round token PnL. A round is flat-to-up only after those costs.

On process start, reload the open round, config, and snapshots from SQLite, then reconcile against live balances. If they match, continue. If they do not, pause and treat it as a mismatch.

## Paper and live

Paper and live are modes of the same engine.

- UI switch between paper and live
- No mandatory paper hour
- The user watches and decides when to arm live
- Paper uses live quotes and marks
- Paper fills only if the live quote still meets the same min-out the bot would have signed
- Paper fills at the quoted output, never better
- Paper uses its own simulated inventory, default **$1000** 50/50 notional, settable on the config tab
- Paper does not read or write the live wallet
- Paper can start without a live XMR bag
- Until an XMR quote exists, paper plumbing on other live pools
- Paper the XMR strategy only when a live XMR quote exists: stagenet if it appears, otherwise mainnet quotes in paper mode

## Dashboard and API

`apps/api` serves Fastify and runs the bot loop in-process. `apps/dashboard` is React + Vite and talks only to that API.

Auth: bearer key from env/secrets. Dashboard asks the user to paste it once per session. Same rule locally and on Railway. No anonymous control routes.

Dashboard v1:

- quotes, edge, inventory, open round, token-count PnL, halt state
- public THORChain address and balances
- start/stop
- paper/live switch
- set live cap
- set timeout window
- confirm top-up or withdrawal
- resume after pause
- manual swap while stopped
- events: halt, kill-switch, mismatch, timeout-flatten
- config tab for strategy numbers

Config tab, defaults as agreed:

- entry edge
- skew bands and close targets
- min clip
- live cap
- timeout window
- flatten-loss cap
- 15% floor
- gas reserve
- stale-mark timeout
- refund-pause count
- stuck-swap block count
- paper starting book

Config saves to SQLite immediately. A change made while a swap is in flight waits until that swap fills or refunds. Mid-round changes apply to the next decision, including the open round’s close check.

Structured logs. Optional webhook/Telegram later.

Bind locally first. Railway after a clean live round-trip. Railway gets trade-only secrets, no withdrawal permission.

## Stack

- pnpm workspaces
- Node 22
- TypeScript, plain functional style: small pure functions, explicit pipes, immutable data
- No Effect or fp-ts in v1
- Zod 4
- Fastify + `@fastify/type-provider-zod`
- React + Vite
- SQLite
- Vitest
- CosmJS `MsgDeposit`

Side effects stay in adapters: THORChain, Binance marks, SQLite, clock.

Repo shape:

- `apps/api`
- `apps/dashboard`
- `packages/protocol` — shared Zod schemas
- `packages/thorchain`
- `packages/venues`
- `packages/strategy`
- `packages/engine-paper`
- `packages/engine-live`

Use THORNode quote/swap APIs, pool and mimir state, Cosmos balances, Binance public marks, and CosmJS for native deposits. Midgard is optional for dashboard history. Do not wrap XMR L1 sends in v1.

Public THORChain endpoints currently include:

- `https://gateway.liquify.com/chain/thorchain_api`
- `https://thornode.thorchain.network`

Liquify public rate limit is 50,000 requests/day per IP unless an `x-client-id` is supplied. Prefer a configurable THORNode base URL.

## Agent coding setup

Repo includes:

- `AGENTS.md`
- Cursor rules for package boundaries
- skills for THORChain quotes/swaps, paper/live engine changes, and dashboard/API changes

Agents may not touch signing or live mode without the live-engine skill.

## Ordered roadmap

1. Scaffold the monorepo, shared Zod schemas, SQLite, `AGENTS.md`, rules, and skills.
2. THORChain read adapters: pool, mimir, halt, network fee, quotes, balances.
3. Binance mark adapter and stale-data checks.
4. Pure strategy: edge, skew, sizing, close, flatten, kill, min-out.
5. Paper engine, fill model, restart recovery, structured logs.
6. Fastify API with bearer auth, then the dashboard including the config tab.
7. Live engine signing, disarmed by default, with refund, stuck-swap, and halt handling.
8. Paper plumbing on live non-XMR pools.
9. When an XMR quote exists: paper the XMR strategy.
10. User funds the wallet, seeds secured XMR, arms live at the $100 default.
11. After a clean live round-trip: optional Railway deploy.
12. Later, out of v1: limit swaps, Rujira trading, XMR L1 sends.

Build the full v1 product before swaps open. The first-days edge is time-limited, and there is still no launch date.
