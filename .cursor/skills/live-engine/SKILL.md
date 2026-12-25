---
name: live-engine
description: Required before touching live signing, MsgDeposit, live arm, refund requotes, stuck-swap pause, or wallet process lock. Use when editing packages/engine-live or signing code in packages/thorchain.
---

# Live engine

Agents may not touch signing or live mode without following this skill.

## Hard rules

- Default mode is paper. Live requires an explicit UI arm.
- Refuse to sign unless live is armed.
- Arm requires both `THOR.RUNE` and `XMR-XMR`, plus a 1 RUNE gas reserve kept outside the 15% inventory floor.
- One API/bot process per wallet. A second live process on the same address is refused (`wallet_lock`).
- Seed stays in env. Never log it. Never send it to the dashboard.
- No mainnet XMR trade until a live quote exists and the user arms it.

## Execution

- CosmJS `MsgDeposit` for native RUNE and secured `XMR-XMR`.
- Memo `=:ASSET:thor1...:MINOUT/1/1`.
- One signed deposit at a time.
- Refund is a no-fill: wait for the next block and requote.
- After 3 refunds in a row, pause new entries until UI resume.
- If a broadcast swap has no fill or refund after 20 blocks, pause and do not send a second swap.

## Do not

- Add withdrawals, arbitrary memos, limit swaps, or XMR L1 sends.
- Auto-flatten on kill. Kill stops new entries and alerts.
