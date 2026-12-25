---
name: paper-live-engine
description: Change the paper or live bot loop, fill model, halt/timeout/kill handling, and SQLite restart recovery. Use when editing packages/engine-paper, packages/engine-live, packages/strategy wiring, or engine persistence.
---

# Paper and live engine

Paper and live are modes of the same rules. Read `docs/spec.md` first.

## Shared rules

- One open round at a time. One in-flight swap at a time.
- Entry at ≥ 50 bps net after fee, slip, and gas, unless config says otherwise.
- Paper fills only if the live quote still meets min-out, and fills at quoted output, never better.
- Halt: open nothing and do not force a close through a broken route.
- Auto-resume only after halt if the bot was running. Manual stop, kill, 3-refund pause, or stuck-swap pause needs UI resume.
- On process start, reload open round, config, and snapshots from SQLite, then reconcile balances.

## Paper

- Own simulated inventory, default $1000 50/50.
- Does not read or write the live wallet.
- Until an XMR quote exists, paper plumbing may use another live pool pair.

## Live

- Default disarmed. Read `.cursor/skills/live-engine/SKILL.md` before signing or arming.
- Live arm requires both bags plus the 1 RUNE gas reserve.

## Persistence

SQLite tables live in `apps/api/src/db`: `config`, `bot_state`, `snapshots`, `rounds`, `fills`, `events`, `wallet_lock`.
