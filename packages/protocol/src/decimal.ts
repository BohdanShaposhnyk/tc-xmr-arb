const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;
const BASE_UNIT_PATTERN = /^\d+$/;

type ParsedDecimal = {
  readonly negative: boolean;
  readonly digits: bigint;
  readonly scale: number;
};

const parseDecimal = (value: string): ParsedDecimal => {
  if (!DECIMAL_PATTERN.test(value)) {
    throw new Error(`expected a decimal string, got ${value}`);
  }
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const [whole = "0", fraction = ""] = unsigned.split(".");
  return {
    negative,
    digits: BigInt(`${whole}${fraction}`),
    scale: fraction.length,
  };
};

const stripTrailingZeros = (value: string): string => {
  if (!value.includes(".")) {
    return value;
  }
  const trimmed = value.replace(/\.?0+$/, "");
  return trimmed === "-0" || trimmed === "" ? "0" : trimmed;
};

const formatScaled = (
  digits: bigint,
  scale: number,
  negative: boolean,
): string => {
  const sign = negative && digits !== 0n ? "-" : "";
  if (scale === 0) {
    return `${sign}${digits.toString()}`;
  }
  const raw = digits.toString().padStart(scale + 1, "0");
  const whole = raw.slice(0, -scale);
  const fraction = raw.slice(-scale);
  return stripTrailingZeros(`${sign}${whole}.${fraction}`);
};

const pow10 = (exp: number): bigint => 10n ** BigInt(exp);

export const baseUnitsToDecimal = (
  baseUnits: string,
  decimals = 8,
): string => {
  if (!BASE_UNIT_PATTERN.test(baseUnits)) {
    throw new Error(`expected a base-unit integer string, got ${baseUnits}`);
  }
  return formatScaled(BigInt(baseUnits), decimals, false);
};

export const decimalToBaseUnits = (
  decimal: string,
  decimals = 8,
): string => {
  const parsed = parseDecimal(decimal);
  if (parsed.negative) {
    throw new Error(`expected a non-negative decimal string, got ${decimal}`);
  }
  if (parsed.scale > decimals) {
    const extra = parsed.scale - decimals;
    const divisor = pow10(extra);
    if (parsed.digits % divisor !== 0n) {
      throw new Error(
        `decimal ${decimal} has more than ${decimals} fractional digits`,
      );
    }
    return (parsed.digits / divisor).toString();
  }
  return (parsed.digits * pow10(decimals - parsed.scale)).toString();
};

export const divDecimal = (
  numerator: string,
  denominator: string,
  maxFractionDigits = 18,
): string => {
  const left = parseDecimal(numerator);
  const right = parseDecimal(denominator);
  if (right.digits === 0n) {
    throw new Error("division by zero");
  }
  const negative = left.negative !== right.negative;
  const scaledNumerator =
    left.digits * pow10(right.scale + maxFractionDigits);
  const scaledDenominator = right.digits * pow10(left.scale);
  const quotient = scaledNumerator / scaledDenominator;
  return formatScaled(quotient, maxFractionDigits, negative);
};
