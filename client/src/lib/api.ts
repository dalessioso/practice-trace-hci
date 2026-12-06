/**
 * Fetch wrapper for the Express API. Adds the Supabase bearer token, parses JSON,
 * and turns error responses into ApiError with the server's message and field details.
 */
const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
export const API_URL = configuredApiUrl
  ? configuredApiUrl.replace(/\/$/, '')
  : !import.meta.env.DEV
    ? ''
    : 'http://localhost:4000';

let tokenGetter: () => string | null = () => null;
let onUnauthorized: () => void = () => {};

/** Called by AuthProvider so every request carries the current token. */
export function configureApi(opts: { getToken: () => string | null; onUnauthorized: () => void }) {
  tokenGetter = opts.getToken;
  onUnauthorized = opts.onUnauthorized;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { path: string; message: string }[],
  ) {
    super(message);
  }
  /** Field errors keyed by path, for forms. */
  fieldErrors() {
    return Object.fromEntries((this.details ?? []).map((d) => [d.path, d.message]));
  }
}

type Options = { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal };

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenGetter();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: opts.method ?? (opts.body || opts.form ? 'POST' : 'GET'),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) onUnauthorized();
    const details = Array.isArray(data.details) ? data.details : undefined;
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, details);
  }
  return data as T;
}

/** Human message for any thrown value. */
export function errorMessage(e: unknown) {
  if (e instanceof ApiError) return e.details?.length ? `${e.message}: ${e.details[0].message}` : e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong';
}
