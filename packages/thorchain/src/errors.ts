export class ThorchainError extends Error {
  readonly status: number | null;
  readonly code: number | null;

  constructor(
    message: string,
    options: { readonly status?: number; readonly code?: number } = {},
  ) {
    super(message);
    this.name = "ThorchainError";
    this.status = options.status ?? null;
    this.code = options.code ?? null;
  }
}

export const isPoolMissingError = (error: unknown): boolean => {
  if (!(error instanceof ThorchainError)) {
    return false;
  }
  return /pool: .+ doesn't exist/i.test(error.message);
};
