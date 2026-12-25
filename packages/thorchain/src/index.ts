export const THORCHAIN_PACKAGE = "@xmr-bot/thorchain" as const;

export type ThorchainClientConfig = {
  readonly baseUrl: string;
  readonly clientId: string;
};
