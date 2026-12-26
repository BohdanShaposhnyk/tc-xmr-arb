import { describe, expect, it } from "vitest";
import { defaultBotConfig } from "@xmr-bot/protocol";
import { decimalToBaseUnitsFloor } from "./amount.js";
import { decideClose } from "./close.js";
import { decide } from "./decide.js";
import { computeEdge } from "./edge.js";
import { decideEntry } from "./entry.js";
import { decideFlatten, flattenLossBps } from "./flatten.js";
import {
  config,
  gasFeeRune,
  inventory,
  market,
  marks,
  openRound,
  quoteAtEdge,
} from "./fixtures.js";
import { decideKill } from "./kill.js";
import { minOutForFairEdge } from "./min-out.js";
import { closeTargetBps, skewPoints } from "./skew.js";
import { computeClipSize } from "./size.js";

const entryInput = (
  quote = quoteAtEdge({
    direction: "rune_to_xmr",
    amountInDecimal: "200",
    executableBps: 80,
  }),
) => ({
  quote,
  marks,
  inventory,
  config,
  gasFeeRune,
  poolDepth: null,
  halted: false,
  stale: false,
  killed: false,
  roundOpen: false,
});

describe("edge", () => {
  it("requires 50 bps net after fee, slip, and gas", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: 80,
    });
    const edge = computeEdge({ quote, marks, gasFeeRune });
    expect(edge.direction).toBe("rune_to_xmr");
    expect(edge.netBps).toBeGreaterThanOrEqual(50);
    expect(edge.gasBps).toBeGreaterThan(0);
    expect(edge.grossBps).toBeGreaterThan(edge.netBps);
  });

  it("treats a thin gross gap as a scratch after costs", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: 20,
      slipBps: 40,
      feeBps: 50,
    });
    const edge = computeEdge({ quote, marks, gasFeeRune });
    expect(edge.grossBps).toBeGreaterThanOrEqual(100);
    expect(edge.netBps).toBeLessThan(50);
    expect(decideEntry(entryInput(quote)).action).toBe("skip");
  });
});

describe("skew and close targets", () => {
  it("uses 50/50 value shares from Binance marks", () => {
    expect(skewPoints(inventory.balances, marks)).toBeCloseTo(0, 6);
    expect(closeTargetBps(inventory.balances, marks, config)).toBe(40);
  });

  it("lowers the close target as skew grows", () => {
    const moderate = { rune: "740", xmr: "1.575" };
    const heavy = { rune: "400", xmr: "2" };
    expect(Math.abs(skewPoints(moderate, marks))).toBeGreaterThan(10);
    expect(closeTargetBps(moderate, marks, config)).toBe(15);
    expect(Math.abs(skewPoints(heavy, marks))).toBeGreaterThan(25);
    expect(closeTargetBps(heavy, marks, config)).toBe(0);
  });
});

describe("sizing", () => {
  it("caps the clip at the live cap and keeps the $30 minimum", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "400",
      executableBps: 80,
    });
    const sized = computeClipSize({
      direction: "rune_to_xmr",
      quote,
      marks,
      inventory,
      config,
      gasFeeRune,
      poolDepth: null,
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(Number(sized.clipUsd)).toBeLessThanOrEqual(config.liveCapUsd);
      expect(Number(sized.clipUsd)).toBeGreaterThanOrEqual(config.minClipUsd);
    }
  });

  it("rejects a clip below $30", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "20",
      executableBps: 80,
    });
    const sized = computeClipSize({
      direction: "rune_to_xmr",
      quote,
      marks,
      inventory,
      config,
      gasFeeRune,
      poolDepth: null,
    });
    expect(sized.ok).toBe(false);
    if (!sized.ok) {
      expect(sized.reason).toBe("clip_below_min");
    }
  });

  it("takes about 40-50% of a thin quoted gap", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "400",
      executableBps: 80,
    });
    const sized = computeClipSize({
      direction: "rune_to_xmr",
      quote,
      marks,
      inventory,
      config: { ...config, liveCapUsd: 400 },
      gasFeeRune,
      poolDepth: { rune: "30000", xmr: "37.5" },
    });
    expect(sized.ok).toBe(true);
    if (sized.ok) {
      expect(Number(sized.clipUsd)).toBeLessThan(100);
    }
  });
});

describe("min-out", () => {
  it("sets min-out to the smallest output that still clears 50 bps, not the full quote", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: 80,
    });
    const minOut = minOutForFairEdge({
      quote,
      marks,
      gasFeeRune,
      minNetBps: defaultBotConfig.entryEdgeBps,
    });
    expect(BigInt(minOut)).toBeLessThan(BigInt(quote.expectedOut));
    expect(BigInt(minOut)).toBeGreaterThan(25_000_000n);
  });
});

describe("entry", () => {
  it("enters when net edge clears 50 bps", () => {
    const decision = decideEntry(entryInput());
    expect(decision.action).toBe("enter");
    if (decision.action === "enter") {
      expect(decision.intent.minOut).not.toBe(decision.intent.quote.expectedOut);
      expect(decision.intent.amountIn).toBe(decimalToBaseUnitsFloor("200"));
    }
  });

  it("does not open a second round", () => {
    expect(decideEntry({ ...entryInput(), roundOpen: true })).toEqual({
      action: "skip",
      reason: "round_open",
      edge: null,
    });
  });
});

describe("close", () => {
  it("closes a balanced round when leftover profit clears 40 bps", () => {
    const entry = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "80",
      executableBps: 80,
    });
    const reverse = quoteAtEdge({
      direction: "xmr_to_rune",
      amountInDecimal: "0.1008",
      executableBps: 400,
    });
    const afterEntry = {
      balances: { rune: "919.98", xmr: "1.3508" },
      snapshotRune: "1000",
      snapshotXmr: "1.25",
    };
    const check = decideClose({
      round: openRound({
        direction: "rune_to_xmr",
        entryAmountIn: entry.amountIn,
        entryAmountOut: entry.expectedOut,
      }),
      reverseQuote: reverse,
      marks,
      inventory: afterEntry,
      config,
      gasFeeRune,
      halted: false,
    });
    expect(check.targetBps).toBe(40);
    expect(check.ok).toBe(true);
    expect(BigInt(check.minOut)).toBeLessThan(BigInt(reverse.expectedOut));
  });

  it("does not close a heavy book at a token loss", () => {
    const entry = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "80",
      executableBps: 80,
    });
    const reverse = quoteAtEdge({
      direction: "xmr_to_rune",
      amountInDecimal: "0.1008",
      executableBps: -120,
    });
    const heavy = {
      balances: { rune: "400", xmr: "2" },
      snapshotRune: "1000",
      snapshotXmr: "1.25",
    };
    const check = decideClose({
      round: openRound({
        direction: "rune_to_xmr",
        entryAmountIn: entry.amountIn,
        entryAmountOut: entry.expectedOut,
      }),
      reverseQuote: reverse,
      marks,
      inventory: heavy,
      config,
      gasFeeRune,
      halted: false,
    });
    expect(check.targetBps).toBe(0);
    expect(check.ok).toBe(false);
  });
});

describe("flatten", () => {
  it("flattens toward 50/50 after timeout if loss stays inside 25 bps", () => {
    const skewed = {
      balances: { rune: "1200", xmr: "1" },
      snapshotRune: "1200",
      snapshotXmr: "1",
    };
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: -10,
    });
    const loss = flattenLossBps({ quote, marks, gasFeeRune });
    expect(loss).toBeLessThanOrEqual(25);
    const check = decideFlatten({
      quote,
      marks,
      inventory: skewed,
      config,
      gasFeeRune,
      halted: false,
      timedOut: true,
    });
    expect(check.ok).toBe(true);
    expect(check.direction).toBe("rune_to_xmr");
  });

  it("skips flatten when the loss would exceed the cap", () => {
    const skewed = {
      balances: { rune: "1200", xmr: "1" },
      snapshotRune: "1200",
      snapshotXmr: "1",
    };
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: -40,
    });
    const check = decideFlatten({
      quote,
      marks,
      inventory: skewed,
      config,
      gasFeeRune,
      halted: false,
      timedOut: true,
    });
    expect(check.ok).toBe(false);
    expect(check.exceedsCap).toBe(true);
    expect(check.reason).toBe("flatten_loss");
  });
});

describe("kill", () => {
  it("kills when a bag would fall through the 15% floor", () => {
    const decision = decideKill({
      inventory,
      config,
      balances: { rune: "150", xmr: "1.25" },
      mismatch: false,
      flattenWouldExceedCap: false,
      closedRound: null,
    });
    expect(decision).toEqual({ kill: true, reason: "inventory_floor" });
  });

  it("kills when a closed round loses more than the flatten allowance", () => {
    const decision = decideKill({
      inventory,
      config,
      balances: { rune: "990", xmr: "1.25" },
      mismatch: false,
      flattenWouldExceedCap: false,
      closedRound: {
        preRune: "1000",
        preXmr: "1.25",
        postRune: "990",
        postXmr: "1.25",
      },
    });
    expect(decision).toEqual({ kill: true, reason: "closed_round_loss" });
  });

  it("kills on mismatch and on a flatten that would exceed the cap", () => {
    expect(
      decideKill({
        inventory,
        config,
        balances: inventory.balances,
        mismatch: true,
        flattenWouldExceedCap: false,
        closedRound: null,
      }),
    ).toEqual({ kill: true, reason: "mismatch" });
    expect(
      decideKill({
        inventory,
        config,
        balances: inventory.balances,
        mismatch: false,
        flattenWouldExceedCap: true,
        closedRound: null,
      }),
    ).toEqual({ kill: true, reason: "flatten_loss" });
  });
});

describe("decide", () => {
  it("holds on halt and enters on a live edge", () => {
    const quote = quoteAtEdge({
      direction: "rune_to_xmr",
      amountInDecimal: "200",
      executableBps: 80,
    });
    expect(
      decide({
        market: market(
          { runeToXmr: quote, xmrToRune: null },
          { halt: { halted: true, reasons: ["pool"] } },
        ),
        inventory,
        config,
        openRound: null,
        killed: false,
        mismatch: false,
      }),
    ).toEqual({ action: "hold", reason: "halted" });

    const entered = decide({
      market: market({ runeToXmr: quote, xmrToRune: null }),
      inventory,
      config,
      openRound: null,
      killed: false,
      mismatch: false,
    });
    expect(entered.action).toBe("trade");
  });
});
