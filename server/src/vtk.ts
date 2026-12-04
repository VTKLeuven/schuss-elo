import { createHash, randomBytes } from 'node:crypto';

import { createSession, newId, sha256 } from './auth.js';
import { SCHUSS_ERROR, type SchussSession } from './contract.js';
import { sql } from './db.js';
import { fail } from './errors.js';

/**
 * "Inloggen met VTK": vtk.be is een OpenID Connect-provider (zie `docs/sso.md`
 * in vtk-website-new), en deze server is daar een gewone client van.
 *
 * Het verloop, met de app als begin- en eindpunt:
 *
 * 1. De app maakt een geheim (`verifier`) en opent in de browser
 *    `/auth/vtk/start?return=<app-url>&challenge=<sha256(verifier)>`.
 * 2. Deze server stuurt door naar vtk.be (`/oauth2/authorize`, met PKCE).
 * 3. vtk.be stuurt terug naar `/api/auth/vtk/callback`. Hier wisselen we de code in,
 *    lezen we wie het is, en maken of vinden we de speler.
 * 4. Daarna sturen we door naar de app-URL met een eenmalige `code` (twee
 *    minuten geldig), en de app ruilt die met haar geheim in voor een sessie
 *    (`POST /auth/vtk/exchange`).
 *
 * Waarom niet rechtstreeks vanuit de app: dan moet elke redirect-URI van de app
 * bij vtk.be geregistreerd staan, en in Expo Go verandert die met elk netwerk.
 * Zo is er één vaste: `<PUBLIC_URL>/api/auth/vtk/callback`.
 *
 * Waarom het geheim in stap 1: `return` komt van wie de link opent. Zonder
 * binding kan iemand een link maken die de code naar zijn eigen adres stuurt, en
 * daarmee inloggen als wie op die link tikte. Met de binding is een code enkel
 * iets waard voor de app die de login zelf begon.
 *
 * Een VTK-account wordt niet gekoppeld aan een bestaand account met hetzelfde
 * e-mailadres: dat adres is hier nooit nagekeken, en koppelen zou wie het eerst
 * registreerde toegang geven tot het account van de echte eigenaar.
 */

type Discovery = { authorization_endpoint: string; token_endpoint: string; userinfo_endpoint: string };

const ISSUER = process.env.VTK_ISSUER?.replace(/\/+$/, '') ?? '';
const CLIENT_ID = process.env.VTK_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.VTK_CLIENT_SECRET ?? '';
const PUBLIC_URL = (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 4000}`).replace(/\/+$/, '');

export const vtkEnabled = Boolean(ISSUER && CLIENT_ID && CLIENT_SECRET);

const STATE_MINUTES = 10;
const CODE_SECONDS = 120;

/** Waar een login mag eindigen: enkel in de app (eigen schema, of Expo Go tijdens het ontwikkelen). */
const RETURN_SCHEMES = ['schuss:', 'exp:', 'exps:'];

export function isAllowedReturnUrl(value: string): boolean {
  try {
    const url = new URL(value);
    // De app (schuss://, of exp:// in Expo Go), of de webversie op dit eigen adres.
    return RETURN_SCHEMES.includes(url.protocol) || url.origin === new URL(PUBLIC_URL).origin;
  } catch {
    return false;
  }
}

let discovery: Promise<Discovery> | null = null;

function discover(): Promise<Discovery> {
  discovery ??= fetch(`${ISSUER}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(8000) })
    .then(async (r) => {
      if (!r.ok) throw new Error(`discovery ${r.status}`);
      return (await r.json()) as Discovery;
    })
    .catch((error) => {
      discovery = null;
      throw error;
    });
  return discovery;
}

function base64url(buffer: Buffer): string {
  return buffer.toString('base64url');
}

function withParams(url: string, params: Record<string, string>): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}${new URLSearchParams(params).toString()}`;
}

/** Stap 2: de URL op vtk.be waar de browser heen moet. */
export async function startUrl(returnUrl: string, appChallenge: string): Promise<string> {
  if (!vtkEnabled) throw fail(SCHUSS_ERROR.vtkUnavailable);
  if (!isAllowedReturnUrl(returnUrl) || !/^[A-Za-z0-9_-]{43}$/.test(appChallenge)) {
    throw fail(SCHUSS_ERROR.invalidRequest);
  }
  const { authorization_endpoint } = await discover();
  const state = base64url(randomBytes(24));
  const verifier = base64url(randomBytes(32));
  await sql`DELETE FROM oauth_states WHERE created_at < now() - make_interval(mins => ${STATE_MINUTES})`;
  await sql`
    INSERT INTO oauth_states (state, verifier, return_url, app_challenge)
    VALUES (${state}, ${verifier}, ${returnUrl}, ${appChallenge})`;
  return withParams(authorization_endpoint, {
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: `${PUBLIC_URL}/api/auth/vtk/callback`,
    scope: 'openid profile email',
    state,
    code_challenge: base64url(createHash('sha256').update(verifier).digest()),
    code_challenge_method: 'S256',
  });
}

/**
 * Stap 3: vtk.be is klaar. Geeft de URL terug waar de browser heen moet: de
 * app, met een eenmalige code of met een fout.
 */
export async function callback(params: { code?: string; state?: string; error?: string }): Promise<string> {
  if (!params.state) throw fail(SCHUSS_ERROR.invalidRequest);
  const [row] = await sql<{ verifier: string; return_url: string; app_challenge: string }[]>`
    DELETE FROM oauth_states
    WHERE state = ${params.state} AND created_at > now() - make_interval(mins => ${STATE_MINUTES})
    RETURNING verifier, return_url, app_challenge`;
  if (!row) throw fail(SCHUSS_ERROR.invalidLoginCode);
  if (params.error || !params.code) return withParams(row.return_url, { error: params.error ?? 'cancelled' });

  try {
    const { token_endpoint, userinfo_endpoint } = await discover();
    const tokenResponse = await fetch(token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: `${PUBLIC_URL}/api/auth/vtk/callback`,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code_verifier: row.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) throw new Error(`token ${tokenResponse.status}`);
    const { access_token } = (await tokenResponse.json()) as { access_token: string };

    const infoResponse = await fetch(userinfo_endpoint, {
      headers: { Authorization: `Bearer ${access_token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!infoResponse.ok) throw new Error(`userinfo ${infoResponse.status}`);
    const info = (await infoResponse.json()) as { sub: string; name?: string; email?: string };
    if (!info.sub) throw new Error('userinfo zonder sub');

    const userId = await userForVtk(info);
    const code = base64url(randomBytes(24));
    await sql`
      INSERT INTO login_codes (code_hash, user_id, app_challenge, expires_at)
      VALUES (${sha256(code)}, ${userId}, ${row.app_challenge}, now() + make_interval(secs => ${CODE_SECONDS}))`;
    return withParams(row.return_url, { code });
  } catch (error) {
    console.error('[vtk] login mislukt', error);
    return withParams(row.return_url, { error: 'vtk_failed' });
  }
}

async function userForVtk(info: { sub: string; name?: string; email?: string }): Promise<string> {
  const [existing] = await sql<{ id: string }[]>`SELECT id FROM users WHERE vtk_sub = ${info.sub} AND deleted_at IS NULL`;
  if (existing) return existing.id;

  const id = newId();
  const name = info.name?.trim() || info.email?.split('@')[0] || 'VTK-lid';
  const email = info.email?.trim().toLowerCase() ?? null;
  // Het e-mailadres enkel overnemen als het hier nog vrij is; zie de uitleg bovenaan.
  await sql`
    INSERT INTO users (id, name, email, vtk_sub)
    VALUES (${id}, ${name}, ${email && !(await emailTaken(email)) ? email : null}, ${info.sub})`;
  return id;
}

async function emailTaken(email: string): Promise<boolean> {
  const [row] = await sql`SELECT 1 FROM users WHERE email = ${email}`;
  return Boolean(row);
}

/** Stap 4: de app ruilt de code en haar geheim in voor een sessie. */
export async function exchange(code: string, verifier: string): Promise<SchussSession> {
  const challenge = base64url(createHash('sha256').update(verifier).digest());
  const [row] = await sql<{ user_id: string }[]>`
    DELETE FROM login_codes
    WHERE code_hash = ${sha256(code)} AND app_challenge = ${challenge} AND expires_at > now()
    RETURNING user_id`;
  if (!row) throw fail(SCHUSS_ERROR.invalidLoginCode);
  return createSession(row.user_id);
}
