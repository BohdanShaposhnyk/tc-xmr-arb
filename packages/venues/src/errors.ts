export class BinanceMarkError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "BinanceMarkError";
    this.status = status;
  }
}
