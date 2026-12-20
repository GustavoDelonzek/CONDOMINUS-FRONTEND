import { TOKEN_STORAGE_KEY } from '../lib/storageKeys';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';

let activeCondoId: string | null = null;

export function setActiveCondoId(condominiumId: string | null) {
  activeCondoId = condominiumId;
}

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

let tokenRefreshedHandler: ((token: string) => void) | null = null;

/** Called with the new JWT after a silent refresh, so the session can save it. */
export function setTokenRefreshedHandler(handler: ((token: string) => void) | null) {
  tokenRefreshedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  /** Which rule refused it, when the API says (e.g. "SLOT_TAKEN" for a reservation). */
  code?: string;

  constructor(status: number, message: string, errors?: Record<string, string[]>, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.code = code;
  }
}

/** Neutral message of a request still refused by the rate limit after the retries. */
export const RATE_LIMIT_MESSAGE = 'Muitas requisições, tente em instantes.';

const NETWORK_ERROR_MESSAGE = 'Não foi possível conectar ao servidor.';

/** Retries of a 429 before giving up with RATE_LIMIT_MESSAGE. */
const MAX_RATE_LIMIT_RETRIES = 2;
/** A longer Retry-After (e.g. the login limit) is not waited for: the user sees the message at once. */
const MAX_RATE_LIMIT_WAIT_MS = 10_000;

/** Wait before repeating a 429: the Retry-After the API sent, or 1 s, 2 s... */
function rateLimitWaitMs(response: Response, attempt: number): number {
  // Only readable cross-origin if the API exposes it (CORS); otherwise the backoff applies.
  const header = response.headers.get('Retry-After');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    const date = Date.parse(header);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  return 1000 * 2 ** attempt;
}

/**
 * fetch that repeats a 429 (Too Many Requests) a few times. The rate limit
 * refuses the request before it runs, so repeating is safe for any method.
 * Network failures become an ApiError with status 0.
 */
async function fetchRetryingRateLimit(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch {
      throw new ApiError(0, NETWORK_ERROR_MESSAGE);
    }
    if (response.status !== 429 || attempt >= MAX_RATE_LIMIT_RETRIES) return response;
    const wait = rateLimitWaitMs(response, attempt);
    if (wait > MAX_RATE_LIMIT_WAIT_MS) return response;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** Error of a refresh that did not say the session is over (429, 5xx, network). */
function isTransientStatus(status: number): boolean {
  return status === 0 || status === 429 || status >= 500;
}

// Paths that must not trigger a refresh on 401: a wrong password is not an
// expired session, and a failed refresh or logout must not refresh again.
const NO_REFRESH_PATHS = new Set(['/v1/login', '/v1/refresh', '/v1/logout']);

let refreshInFlight: Promise<string | null> | null = null;

/** Token saved by this or another tab (the refresh rotates it in localStorage). */
function storedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The JWT `sub` claim (user id), or null when the token cannot be read. */
function tokenSubject(token: string): string | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const sub = JSON.parse(json)?.sub;
    return sub === undefined || sub === null ? null : String(sub);
  } catch {
    return null;
  }
}

/**
 * A token saved by another tab may belong to someone else (logout and login
 * as another user there): only adopt it if it is the same user, otherwise
 * this tab would keep showing the old user's data with the new user's token.
 */
function isSameUser(token: string, failedToken: string): boolean {
  const subject = tokenSubject(token);
  return subject !== null && subject === tokenSubject(failedToken);
}

function adoptToken(token: string) {
  authToken = token;
  tokenRefreshedHandler?.(token);
}

/**
 * New token, null when the API refused the refresh (the session is over), or
 * an ApiError when the refresh could not be done now (429, 5xx, network):
 * that is not an expired session and must not log out.
 */
async function callRefresh(expiredToken: string): Promise<string | null | ApiError> {
  let response: Response;
  try {
    response = await fetchRetryingRateLimit(`${BASE_URL}/v1/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${expiredToken}` },
    });
  } catch (err) {
    return err instanceof ApiError ? err : new ApiError(0, NETWORK_ERROR_MESSAGE);
  }
  if (response.ok) {
    const data = await response.json().catch(() => null);
    if (typeof data?.token === 'string') return data.token;
    return null;
  }
  if (response.status === 429) return new ApiError(429, RATE_LIMIT_MESSAGE);
  if (isTransientStatus(response.status)) {
    return new ApiError(response.status, 'O servidor não respondeu. Tente novamente em instantes.');
  }
  return null;
}

/**
 * New token to retry a request that got a 401 with `failedToken`, or null when
 * the session is over. Rejects with an ApiError when the refresh could not be
 * done now (429, 5xx, network): the session stays. Single-flight: the backend
 * accepts each token for one refresh only (no grace period), so concurrent
 * 401s share the same call.
 */
function renewToken(failedToken: string): Promise<string | null> {
  // Another request (or another tab) already swapped the token: just retry.
  if (authToken && authToken !== failedToken) return Promise.resolve(authToken);
  const fromStorage = storedToken();
  if (fromStorage && fromStorage !== failedToken) {
    if (!isSameUser(fromStorage, failedToken)) return Promise.resolve(null);
    adoptToken(fromStorage);
    return Promise.resolve(fromStorage);
  }

  if (!refreshInFlight) {
    refreshInFlight = callRefresh(failedToken)
      .then((result) => {
        if (typeof result === 'string') {
          adoptToken(result);
          return result;
        }
        // A refused refresh may mean another tab refreshed this same token
        // first; its new token is in localStorage.
        const next = storedToken();
        if (next && next !== failedToken && isSameUser(next, failedToken)) {
          adoptToken(next);
          return next;
        }
        if (result instanceof ApiError) throw result;
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * fetch with the JWT; on the first 401 renews the token once and repeats the
 * request. A second 401 (or a refused refresh) is returned to the caller,
 * which logs out as before. A refresh that could not be done now (429, 5xx,
 * network) throws its ApiError instead: never a logout. A 429 is repeated
 * with backoff before it reaches the caller.
 */
async function fetchWithAuth(path: string, token: string | null, init: (token: string | null) => RequestInit): Promise<Response> {
  const response = await fetchRetryingRateLimit(`${BASE_URL}${path}`, init(token));

  if (response.status !== 401 || !token || NO_REFRESH_PATHS.has(path)) return response;

  const newToken = await renewToken(token);
  if (!newToken) return response;

  return fetchRetryingRateLimit(`${BASE_URL}${path}`, init(newToken));
}

/** Only a 401 for a request sent with a token (after the refresh failed) ends the session. */
function isSessionOver(status: number, token: string | null): boolean {
  return status === 401 && !!token;
}

/** Message of a failed response: 429 gets the neutral one, never "sessão expirou". */
function errorMessage(status: number, data: { message?: unknown } | null, path: string): string {
  if (status === 429) return RATE_LIMIT_MESSAGE;
  return typeof data?.message === 'string' ? data.message : `Erro ${status} ao chamar ${path}`;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  condoId?: string | null;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, condoId } = options;
  const effectiveToken = token ?? authToken;
  const effectiveCondoId = condoId !== undefined ? condoId : activeCondoId;

  // A FormData body (file upload) goes as multipart: the browser sets the
  // Content-Type with the boundary.
  const isFormData = body instanceof FormData;

  const response = await fetchWithAuth(path, effectiveToken, (bearer) => ({
    method,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      Accept: 'application/json',
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(effectiveCondoId ? { 'X-Condo-Id': effectiveCondoId } : {}),
    },
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  }));

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (isSessionOver(response.status, effectiveToken)) {
      unauthorizedHandler?.();
    }
    const message = errorMessage(response.status, data, path);
    const code = typeof data?.code === 'string' ? data.code : undefined;
    throw new ApiError(response.status, message, data?.errors, code);
  }

  return data as T;
}

/**
 * GET of a file behind the API's auth (JWT and X-Condo-Id), e.g. the photo of
 * an occurrence (CONDOMINUS#11). An <img src> cannot send the token, so the
 * file comes as a Blob for URL.createObjectURL.
 */
export async function apiRequestBlob(path: string, options: Pick<RequestOptions, 'token' | 'condoId'> = {}): Promise<Blob> {
  const { token, condoId } = options;
  const effectiveToken = token ?? authToken;
  const effectiveCondoId = condoId !== undefined ? condoId : activeCondoId;

  const response = await fetchWithAuth(path, effectiveToken, (bearer) => ({
    headers: {
      // Without it Laravel renders auth errors as HTML (500), not a JSON 401.
      Accept: 'application/json',
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(effectiveCondoId ? { 'X-Condo-Id': effectiveCondoId } : {}),
    },
  }));

  if (!response.ok) {
    if (isSessionOver(response.status, effectiveToken)) {
      unauthorizedHandler?.();
    }
    const data = await response.json().catch(() => null);
    const message = errorMessage(response.status, data, path);
    throw new ApiError(response.status, message, data?.errors);
  }

  try {
    return await response.blob();
  } catch {
    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  }
}
