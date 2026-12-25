import { baseUnitsToDecimal, type BagBalances } from "@xmr-bot/protocol";
import { BankBalanceSchema } from "./schemas.js";

export const RUNE_DENOM = "rune";
export const XMR_SECURED_DENOM = "xmr-xmr";

export type NativeBalances = {
  readonly runeBaseUnits: string;
  readonly xmrBaseUnits: string;
  readonly rune: string;
  readonly xmr: string;
};

const amountForDenom = (
  balances: readonly { readonly denom: string; readonly amount: string }[],
  denom: string,
): string => {
  const match = balances.find(
    (entry) => entry.denom.toLowerCase() === denom.toLowerCase(),
  );
  return match?.amount ?? "0";
};

export const parseBankBalances = (body: unknown): NativeBalances => {
  const cosmos = parseBalanceList(body);
  const runeBaseUnits = amountForDenom(cosmos, RUNE_DENOM);
  const xmrBaseUnits = amountForDenom(cosmos, XMR_SECURED_DENOM);
  return {
    runeBaseUnits,
    xmrBaseUnits,
    rune: baseUnitsToDecimal(runeBaseUnits),
    xmr: baseUnitsToDecimal(xmrBaseUnits),
  };
};

const parseBalanceList = (
  body: unknown,
): readonly { readonly denom: string; readonly amount: string }[] => {
  if (typeof body !== "object" || body === null) {
    throw new Error("balances payload was not an object");
  }
  const record = body as Record<string, unknown>;
  const list = Array.isArray(record.balances)
    ? record.balances
    : Array.isArray(record.result)
      ? record.result
      : null;
  if (list === null) {
    throw new Error("balances payload missing balances");
  }
  return list.map((entry) => BankBalanceSchema.parse(entry));
};

export const toBagBalances = (balances: NativeBalances): BagBalances => ({
  rune: balances.rune,
  xmr: balances.xmr,
});
