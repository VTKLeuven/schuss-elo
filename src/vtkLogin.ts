import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { ApiError, baseUrl } from './api/client';
import type { SchussSession } from './api/contract';
import { schuss } from './api/schuss';

/**
 * "Inloggen met VTK", aan de kant van de app. Het verloop staat uitgelegd in
 * `server/src/vtk.ts`; hier het stuk van de app:
 *
 * 1. Een geheim (`verifier`) maken dat enkel deze app kent, en de hash ervan
 *    meegeven aan de server.
 * 2. De login openen in de systeembrowser (een "auth session": die sluit
 *    vanzelf zodra de server naar `returnUrl` doorstuurt).
 * 3. De eenmalige code uit die URL, samen met het geheim, inruilen voor een sessie.
 *
 * `Linking.createURL('auth')` geeft in Expo Go iets als
 * `exp://192.168.1.20:8081/--/auth` en in een echte build `schuss://auth`; de
 * server aanvaardt enkel die twee soorten.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function base64url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += ALPHABET[n & 63];
  }
  return out;
}

function base64ToBase64url(value: string): string {
  return value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** `null`: de gebruiker brak af. */
export async function loginWithVtk(): Promise<SchussSession | null> {
  const verifier = base64url(Crypto.getRandomBytes(32));
  const challenge = base64ToBase64url(
    await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
      encoding: Crypto.CryptoEncoding.BASE64,
    }),
  );
  const returnUrl = Linking.createURL('auth');
  const start = `${baseUrl()}/api/auth/vtk/start?return=${encodeURIComponent(returnUrl)}&challenge=${challenge}`;

  const result = await WebBrowser.openAuthSessionAsync(start, returnUrl);
  if (result.type !== 'success') return null;

  const params = Linking.parse(result.url).queryParams ?? {};
  const code = typeof params.code === 'string' ? params.code : null;
  if (!code) {
    if (params.error === 'cancelled' || params.error === 'access_denied') return null;
    throw new ApiError('Inloggen met VTK lukte niet. Probeer opnieuw.', 401, 'INVALID_LOGIN_CODE');
  }
  return schuss.vtkExchange(code, verifier);
}
