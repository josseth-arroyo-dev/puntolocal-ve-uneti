import { ApiErrorDetail, ApiErrorEnvelope, ApiSuccessEnvelope } from '../types/api';

const TOKEN_STORAGE_KEY = 'puntolocal_ve_jwt';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null): void {
  unauthorizedListener = listener;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

/**
 * Resuelve rutas locales relativas de imágenes (/uploads/products/...) manteniendo
 * operación 100% offline tanto en modo local unificado (:3000) como con proxy Vite (:5173).
 */
export function resolveAssetUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null;
  if (relativePath.startsWith('blob:') || relativePath.startsWith('data:')) {
    return relativePath;
  }
  const normalized = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    try {
      const origin = new URL(API_BASE_URL).origin;
      return `${origin}${normalized}`;
    } catch {
      return normalized;
    }
  }
  return normalized;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let url = `${API_BASE_URL}${normalizedPath}`;

  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    if (qs) {
      url += `?${qs}`;
    }
  }

  return url;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (!options.skipAuth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'No se pudo conectar con el servidor local/API. Verifica que el backend esté activo.',
    );
  }

  let payload: ApiSuccessEnvelope<T> | ApiErrorEnvelope | null = null;
  try {
    payload = (await response.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || !payload.ok) {
    const errPayload = payload && !payload.ok ? payload.error : null;
    const status = response.status;
    const code = errPayload?.code ?? 'API_ERROR';
    const message = errPayload?.message ?? `Error del servidor (HTTP ${status})`;
    const details = errPayload?.details ?? [];

    if (status === 401 && !options.skipAuth && unauthorizedListener) {
      setStoredToken(null);
      unauthorizedListener();
    }

    throw new ApiClientError(status, code, message, details);
  }

  return payload.data;
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.details.length > 0) {
      return `${err.message}: ${err.details.map((d) => d.message).join(' · ')}`;
    }
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Ocurrió un error inesperado';
}
