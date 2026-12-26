import { describe, expect, it } from "vitest";
import {
  addDecimal,
  applyBpsCeil,
  bpsOf,
  cmpDecimal,
  decimalToBaseUnitsCeil,
  decimalToBaseUnitsFloor,
  divDecimal,
  mulDecimal,
  ratioBpsFloor,
  subDecimal,
} from "./amount.js";

describe("strategy amount math", () => {
  it("adds, subtracts, multiplies, and divides decimal strings", () => {
    expect(addDecimal("1.25", "0.75")).toBe("2");
    expect(subDecimal("1", "0.02")).toBe("0.98");
    expect(mulDecimal("1.25", "400")).toBe("500");
    expect(divDecimal("400", "0.5")).toBe("800");
    expect(cmpDecimal("1.0", "1")).toBe(0);
  });

  it("converts token decimals to base units without JS floats", () => {
    expect(decimalToBaseUnitsFloor("0.25")).toBe("25000000");
    expect(decimalToBaseUnitsCeil("0.250000001")).toBe("25000001");
  });

  it("computes conservative bps and ceil min-out amounts", () => {
    expect(ratioBpsFloor("0.252", "0.25")).toBe(80);
    expect(bpsOf("0.01", "100")).toBe(1);
    expect(applyBpsCeil("0.25", 50)).toBe("0.25125");
  });
});
