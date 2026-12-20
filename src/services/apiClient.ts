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

async function callRefresh(expiredToken: string): Promise<string | null> {
  try {
    const response = await fetch(`${BASE_URL}/v1/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${expiredToken}` },
    });
    if (response.ok) {
      const data = await response.json().catch(() => null);
      if (typeof data?.token === 'string') return data.token;
    }
  } catch {
    // Network failure: handled below like a refused refresh.
  }
  return null;
}

/**
 * New token to retry a request that got a 401 with `failedToken`, or null when
 * the session is over. Single-flight: the backend accepts each token for one
 * refresh only (no grace period), so concurrent 401s share the same call.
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
      .then((token) => {
        if (token) {
          adoptToken(token);
          return token;
        }
        // A refused refresh may mean another tab refreshed this same token
        // first; its new token is in localStorage.
        const next = storedToken();
        if (!next || next === failedToken || !isSameUser(next, failedToken)) return null;
        adoptToken(next);
        return next;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * fetch with the JWT; on the first 401 renews the token once and repeats the
 * request. A second 401 (or a failed refresh) is returned to the caller, which
 * logs out as before.
 */
async function fetchWithAuth(path: string, token: string | null, init: (token: string | null) => RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, init(token));
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }

  if (response.status !== 401 || !token || NO_REFRESH_PATHS.has(path)) return response;

  const newToken = await renewToken(token);
  if (!newToken) return response;

  try {
    return await fetch(`${BASE_URL}${path}`, init(newToken));
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }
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
    if (response.status === 401) {
      unauthorizedHandler?.();
    }
    const message = typeof data?.message === 'string' ? data.message : `Erro ${response.status} ao chamar ${path}`;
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
    if (response.status === 401) {
      unauthorizedHandler?.();
    }
    const data = await response.json().catch(() => null);
    const message = typeof data?.message === 'string' ? data.message : `Erro ${response.status} ao chamar ${path}`;
    throw new ApiError(response.status, message, data?.errors);
  }

  try {
    return await response.blob();
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }
}
