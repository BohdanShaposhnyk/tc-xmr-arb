---
name: thorchain-quotes-swaps
description: Work on THORChain quotes, pool/mimir/halt reads, fees, balances, and swap memos. Use when editing packages/thorchain, quote polling, min-out, streaming /1/1, or MsgDeposit memo construction.
---

# THORChain quotes and swaps

Read `docs/spec.md` and `packages/thorchain` before changing this area.

## Reads

- Configurable THORNode base URL: `THORNODE_URL`.
- Public endpoints include `https://gateway.liquify.com/chain/thorchain_api` and `https://thornode.thorchain.network`.
- Quote both directions from `/thorchain/quote/swap`. Do not cache quotes. Quote endpoints are about 1 req/s per IP.
- Force `streaming_interval=1&streaming_quantity=1`.
- Read pool status, mimir halt flags, and `native_tx_fee_rune` from `/thorchain/network`.
- Cosmos balances for `rune` and `xmr-xmr`.
- Skip trading if the quote is not from the latest block.

## Swaps

- Market memo only: `=:ASSET:thor1...:MINOUT/1/1`.
- Destination is the bot THOR address. No affiliate.
- Min-out is the smallest output that still clears the current rule, not the full quote.
- Signing lives in the live engine. Read `.cursor/skills/live-engine/SKILL.md` before touching `MsgDeposit`.

## Do not

- Use default advanced-queue streaming.
- Add limit-swap memos (`=<`).
- Wrap XMR L1 sends.
