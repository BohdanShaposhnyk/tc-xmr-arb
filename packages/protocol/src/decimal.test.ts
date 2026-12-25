import { describe, expect, it } from "vitest";
import {
  baseUnitsToDecimal,
  decimalToBaseUnits,
  divDecimal,
} from "./decimal.js";

describe("decimal helpers", () => {
  it("converts 1e8 base units to decimal strings", () => {
    expect(baseUnitsToDecimal("2000000")).toBe("0.02");
    expect(baseUnitsToDecimal("100000000")).toBe("1");
    expect(baseUnitsToDecimal("0")).toBe("0");
  });

  it("converts decimal strings back to 1e8 base units", () => {
    expect(decimalToBaseUnits("0.02")).toBe("2000000");
    expect(decimalToBaseUnits("1")).toBe("100000000");
    expect(decimalToBaseUnits("2.5")).toBe("250000000");
  });

  it("divides Binance marks without using JS floats", () => {
    expect(divDecimal("411.10800000", "0.48500000", 12)).toBe(
      "847.645360824742",
    );
  });
});
