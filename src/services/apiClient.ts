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

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        Accept: 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
        ...(effectiveCondoId ? { 'X-Condo-Id': effectiveCondoId } : {}),
      },
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }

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

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: {
        // Without it Laravel renders auth errors as HTML (500), not a JSON 401.
        Accept: 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
        ...(effectiveCondoId ? { 'X-Condo-Id': effectiveCondoId } : {}),
      },
    });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }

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
