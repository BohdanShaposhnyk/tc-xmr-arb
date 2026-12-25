import { ThorchainError } from "./errors.js";
import { ThorchainErrorBodySchema } from "./schemas.js";

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export type ThorchainHttpConfig = {
  readonly baseUrl: string;
  readonly clientId: string;
  readonly fetchFn: FetchLike;
};

const trimTrailingSlash = (value: string): string =>
  value.endsWith("/") ? value.slice(0, -1) : value;

export const joinUrl = (
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, string>>,
): string => {
  const url = new URL(`${trimTrailingSlash(baseUrl)}${path}`);
  if (query !== undefined) {
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
};

const requestHeaders = (clientId: string): Record<string, string> => {
  const headers: Record<string, string> = {
    accept: "application/json",
    "cache-control": "no-cache",
    pragma: "no-cache",
  };
  if (clientId.length > 0) {
    headers["x-client-id"] = clientId;
  }
  return headers;
};

const parseJsonBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (text.length === 0) {
    throw new ThorchainError("empty THORNode response", {
      status: response.status,
    });
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ThorchainError("THORNode response was not JSON", {
      status: response.status,
    });
  }
};

const throwIfErrorBody = (body: unknown, status: number): void => {
  const parsed = ThorchainErrorBodySchema.safeParse(body);
  if (parsed.success) {
    throw new ThorchainError(parsed.data.message, {
      status,
      code: parsed.data.code,
    });
  }
};

export const getJson = async (
  config: ThorchainHttpConfig,
  path: string,
  query?: Readonly<Record<string, string>>,
): Promise<unknown> => {
  const url = joinUrl(config.baseUrl, path, query);
  const response = await config.fetchFn(url, {
    method: "GET",
    headers: requestHeaders(config.clientId),
  });
  const body = await parseJsonBody(response);
  throwIfErrorBody(body, response.status);
  if (!response.ok) {
    throw new ThorchainError(`THORNode HTTP ${response.status} for ${path}`, {
      status: response.status,
    });
  }
  return body;
};
