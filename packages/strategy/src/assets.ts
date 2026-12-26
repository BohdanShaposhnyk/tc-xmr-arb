import type { Asset, Direction, SwapQuote } from "@xmr-bot/protocol";

export const RUNE_ASSET = "THOR.RUNE" as const;
export const XMR_ASSET = "XMR-XMR" as const;

export const directionFromAssets = (
  fromAsset: Asset,
  toAsset: Asset,
): Direction => {
  if (fromAsset === RUNE_ASSET && toAsset === XMR_ASSET) {
    return "rune_to_xmr";
  }
  if (fromAsset === XMR_ASSET && toAsset === RUNE_ASSET) {
    return "xmr_to_rune";
  }
  throw new Error(`unsupported swap ${fromAsset} -> ${toAsset}`);
};

export const assetsFromDirection = (
  direction: Direction,
): { readonly fromAsset: Asset; readonly toAsset: Asset } =>
  direction === "rune_to_xmr"
    ? { fromAsset: RUNE_ASSET, toAsset: XMR_ASSET }
    : { fromAsset: XMR_ASSET, toAsset: RUNE_ASSET };

export const reverseDirection = (direction: Direction): Direction =>
  direction === "rune_to_xmr" ? "xmr_to_rune" : "rune_to_xmr";

export const quoteForDirection = (
  quotes: {
    readonly runeToXmr: SwapQuote | null;
    readonly xmrToRune: SwapQuote | null;
  },
  direction: Direction,
): SwapQuote | null =>
  direction === "rune_to_xmr" ? quotes.runeToXmr : quotes.xmrToRune;
