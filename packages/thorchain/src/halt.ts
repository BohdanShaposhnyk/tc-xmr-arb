import type { HaltState } from "@xmr-bot/protocol";
import type {
  InboundAddress,
  ThorchainMimir,
  ThorchainNetwork,
  ThorchainPool,
} from "./schemas.js";

export type PoolRead =
  | { readonly status: "ok"; readonly pool: ThorchainPool }
  | {
      readonly status: "missing";
      readonly asset: string;
      readonly message: string;
    };

const mimirNumber = (mimir: ThorchainMimir, key: string): number | undefined =>
  mimir[key];

const isPositiveHalt = (value: number | undefined): boolean =>
  value !== undefined && value > 0;

export const normalizeMimir = (
  raw: Readonly<Record<string, number | string>>,
): ThorchainMimir => {
  const next: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parsed = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(parsed)) {
      next[key] = parsed;
    }
  }
  return next;
};

export const scannerPaused = (mimir: ThorchainMimir): boolean => {
  const value = mimirNumber(mimir, "HALTSCANNERXMR");
  return value === undefined || value !== 0;
};

export const deriveXmrHaltState = (input: {
  readonly mimir: ThorchainMimir;
  readonly pool: PoolRead;
  readonly network: ThorchainNetwork;
  readonly inbound: readonly InboundAddress[];
}): HaltState => {
  const { mimir, pool, network, inbound } = input;
  const xmrInbound = inbound.find((entry) => entry.chain === "XMR");
  const reasons = [
    isPositiveHalt(mimirNumber(mimir, "HALTTRADING")) ? "HALTTRADING" : null,
    isPositiveHalt(mimirNumber(mimir, "HALTTHORCHAIN")) ? "HALTTHORCHAIN" : null,
    isPositiveHalt(mimirNumber(mimir, "HALTCHAINGLOBAL"))
      ? "HALTCHAINGLOBAL"
      : null,
    isPositiveHalt(mimirNumber(mimir, "HALTSIGNING")) ? "HALTSIGNING" : null,
    isPositiveHalt(mimirNumber(mimir, "HALTSECUREDGLOBAL"))
      ? "HALTSECUREDGLOBAL"
      : null,
    isPositiveHalt(mimirNumber(mimir, "HALTXMRCHAIN")) ? "HALTXMRCHAIN" : null,
    isPositiveHalt(mimirNumber(mimir, "HALTXMRTRADING"))
      ? "HALTXMRTRADING"
      : null,
    isPositiveHalt(mimirNumber(mimir, "HALTSIGNINGXMR"))
      ? "HALTSIGNINGXMR"
      : null,
    scannerPaused(mimir) ? "HALTSCANNERXMR" : null,
    pool.status === "missing" ? "XMR.XMR pool is not listed" : null,
    pool.status === "ok" && pool.pool.status !== "Available"
      ? `pool status ${pool.pool.status}`
      : null,
    pool.status === "ok" && pool.pool.trading_halted
      ? "pool trading_halted"
      : null,
    network.xmr_active_vault_ready === false
      ? "xmr_active_vault_ready=false"
      : null,
    xmrInbound === undefined ? "XMR inbound address is not listed" : null,
    xmrInbound?.halted === true ? "XMR inbound halted" : null,
    xmrInbound?.global_trading_paused === true ? "global trading paused" : null,
    xmrInbound?.chain_trading_paused === true
      ? "XMR chain trading paused"
      : null,
  ].filter((reason): reason is string => reason !== null);

  return {
    halted: reasons.length > 0,
    reasons,
  };
};
