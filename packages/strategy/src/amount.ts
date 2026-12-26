const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;
const BASE_UNIT_PATTERN = /^\d+$/;

export const TOKEN_DECIMALS = 8;
export const WORK_SCALE = 18;
export const BPS_DENOM = 10_000n;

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

const pow10 = (exp: number): bigint => 10n ** BigInt(exp);

const stripTrailingZeros = (value: string): string => {
  if (!value.includes(".")) {
    return value;
  }
  const trimmed = value.replace(/\.?0+$/, "");
  return trimmed === "-0" || trimmed === "" ? "0" : trimmed;
};

export const formatScaled = (
  digits: bigint,
  scale: number,
  negative = false,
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

export const toScaled = (value: string, scale = WORK_SCALE): bigint => {
  const parsed = parseDecimal(value);
  const signed = parsed.negative ? -parsed.digits : parsed.digits;
  if (parsed.scale === scale) {
    return signed;
  }
  if (parsed.scale < scale) {
    return signed * pow10(scale - parsed.scale);
  }
  return signed / pow10(parsed.scale - scale);
};

export const fromScaled = (value: bigint, scale = WORK_SCALE): string => {
  const negative = value < 0n;
  const digits = negative ? -value : value;
  return formatScaled(digits, scale, negative);
};

export const cmpDecimal = (left: string, right: string): number => {
  const delta = toScaled(left) - toScaled(right);
  if (delta === 0n) {
    return 0;
  }
  return delta > 0n ? 1 : -1;
};

export const addDecimal = (left: string, right: string): string =>
  fromScaled(toScaled(left) + toScaled(right));

export const subDecimal = (left: string, right: string): string =>
  fromScaled(toScaled(left) - toScaled(right));

export const mulDecimal = (left: string, right: string): string =>
  fromScaled((toScaled(left) * toScaled(right)) / pow10(WORK_SCALE));

export const divDecimal = (
  numerator: string,
  denominator: string,
): string => {
  const right = toScaled(denominator);
  if (right === 0n) {
    throw new Error("division by zero");
  }
  return fromScaled((toScaled(numerator) * pow10(WORK_SCALE)) / right);
};

export const minDecimal = (left: string, right: string): string =>
  cmpDecimal(left, right) <= 0 ? left : right;

export const maxDecimal = (left: string, right: string): string =>
  cmpDecimal(left, right) >= 0 ? left : right;

export const absDecimal = (value: string): string =>
  value.startsWith("-") ? value.slice(1) : value;

export const isPositiveDecimal = (value: string): boolean =>
  cmpDecimal(value, "0") > 0;

export const numberToDecimal = (value: number): string => {
  if (!Number.isFinite(value)) {
    throw new Error(`expected a finite number, got ${value}`);
  }
  return stripTrailingZeros(value.toFixed(8));
};

export const baseUnitsToDecimal = (
  baseUnits: string,
  decimals = TOKEN_DECIMALS,
): string => {
  if (!BASE_UNIT_PATTERN.test(baseUnits)) {
    throw new Error(`expected a base-unit integer string, got ${baseUnits}`);
  }
  return formatScaled(BigInt(baseUnits), decimals, false);
};

export const decimalToBaseUnitsFloor = (
  decimal: string,
  decimals = TOKEN_DECIMALS,
): string => {
  const scaled = toScaled(decimal, decimals);
  if (scaled < 0n) {
    throw new Error(`expected a non-negative decimal string, got ${decimal}`);
  }
  return scaled.toString();
};

export const decimalToBaseUnitsCeil = (
  decimal: string,
  decimals = TOKEN_DECIMALS,
): string => {
  const parsed = parseDecimal(decimal);
  if (parsed.negative) {
    throw new Error(`expected a non-negative decimal string, got ${decimal}`);
  }
  if (parsed.scale <= decimals) {
    return (parsed.digits * pow10(decimals - parsed.scale)).toString();
  }
  const extra = parsed.scale - decimals;
  const divisor = pow10(extra);
  const quotient = parsed.digits / divisor;
  const bumped = parsed.digits % divisor === 0n ? quotient : quotient + 1n;
  return bumped.toString();
};

export const bpsOf = (part: string, whole: string): number => {
  const denom = toScaled(whole);
  if (denom === 0n) {
    return 0;
  }
  return Number((toScaled(part) * BPS_DENOM) / denom);
};

export const applyBpsCeil = (amount: string, bps: number): string => {
  const scaled = toScaled(amount);
  const numer = scaled * (BPS_DENOM + BigInt(bps));
  const bumped =
    numer % BPS_DENOM === 0n ? numer / BPS_DENOM : numer / BPS_DENOM + 1n;
  return fromScaled(bumped);
};

export const ratioBpsFloor = (output: string, fair: string): number => {
  const fairScaled = toScaled(fair);
  if (fairScaled <= 0n) {
    return 0;
  }
  const delta = toScaled(output) - fairScaled;
  return Number((delta * BPS_DENOM) / fairScaled);
};

export const pctOf = (amount: string, pct: number): string =>
  mulDecimal(amount, divDecimal(numberToDecimal(pct), "100"));
