import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { prefs, secrets } from '../storage';
import type { SchussErrorBody, SchussErrorCode } from './contract';

/**
 * De HTTP-laag naar de Schuss-server (`server/` in deze repo).
 *
 * Wie je bent, zit in een sessietoken dat de server gaf bij het registreren of
 * inloggen. Het staat in de beveiligde opslag van het toestel en gaat mee als
 * `Authorization: Bearer`. Geen cookies.
 */

const BASE_URL_KEY = 'base-url';
const TOKEN_KEY = 'session-token';

/** Waar de echte server staat. */
export const PRODUCTION_URL = 'https://schuss.vtk.be';

/**
 * Waar de server staat:
 * - `EXPO_PUBLIC_API_URL`, als die gezet is;
 * - op het web: het adres van de pagina zelf (schuss.vtk.be serveert app en API samen);
 * - tijdens het ontwikkelen in Expo Go: dezelfde computer als Metro, op poort 4000;
 * - anders (de App Store-app, een EAS update): schuss.vtk.be.
 */
function defaultUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && !__DEV__) return window.location.origin;
  // Enkel tijdens het ontwikkelen: in een gepubliceerde update wijst hostUri niet naar je computer.
  const host = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : undefined;
  if (host) return `http://${host}:4000`;
  return __DEV__ ? 'http://localhost:4000' : PRODUCTION_URL;
}

const DEFAULT_BASE_URL = defaultUrl();

export function baseUrl(): string {
  try {
    return prefs.get(BASE_URL_KEY) || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export function defaultBaseUrl(): string {
  return DEFAULT_BASE_URL;
}

/** Een ander serveradres. Leeg = terug naar de standaard. Je wordt daarbij uitgelogd. */
export function setBaseUrl(value: string): void {
  const next = value.trim().replace(/\/+$/, '');
  if (!next || next === DEFAULT_BASE_URL) prefs.remove(BASE_URL_KEY);
  else prefs.set(BASE_URL_KEY, next);
  setToken(null);
}

let token: string | null | undefined;

export function getToken(): string | null {
  if (token === undefined) {
    try {
      token = secrets.get(TOKEN_KEY);
    } catch {
      token = null;
    }
  }
  return token;
}

export function setToken(value: string | null): void {
  token = value;
  if (value) secrets.set(TOKEN_KEY, value);
  else void secrets.remove(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthenticated() {
    return this.status === 401 && this.code === 'UNAUTHENTICATED';
  }

  is(code: SchussErrorCode) {
    return this.code === code;
  }
}

export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super('Geen verbinding met de server.');
    this.name = 'NetworkError';
    this.cause = cause;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  timeout?: number;
};

export async function apiFetch<T>(path: string, options: Options = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 12_000);
  const current = getToken();

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(current ? { Authorization: `Bearer ${current}` } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch (error) {
    throw new NetworkError(error);
  } finally {
    clearTimeout(timer);
  }

  const payload = (await response.json().catch(() => null)) as (T & Partial<SchussErrorBody>) | null;
  if (!response.ok) {
    throw new ApiError(payload?.message ?? `Fout ${response.status}`, response.status, payload?.error);
  }
  if (payload === null) throw new ApiError('Leeg antwoord van de server.', response.status);
  return payload;
}

/** Een leesbare zin voor elke fout, voor in een melding. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof NetworkError) return error.message;
  return 'Er ging iets mis.';
}
