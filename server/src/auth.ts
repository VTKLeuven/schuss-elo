import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { SCHUSS_ERROR, SCHUSS_PASSWORD_MIN, type SchussSession } from './contract.js';
import { sql } from './db.js';
import { fail } from './errors.js';

/**
 * Accounts en sessies.
 *
 * Eigen accounts met e-mail en wachtwoord, omdat niet elke kring een account op
 * een kringsite heeft. "Inloggen met VTK" (`vtk.ts`) komt op hetzelfde uit: een
 * gebruiker hier, en een sessie.
 *
 * Een sessie is een willekeurig token dat de app bewaart (in de beveiligde
 * opslag van het toestel) en meestuurt als `Authorization: Bearer`. Hier staat
 * enkel de SHA-256 ervan: een gelekte database geeft dus geen bruikbare tokens.
 * Wachtwoorden met scrypt uit Node zelf, zonder native module.
 */

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number, options: object) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Een sessie leeft negentig dagen na het laatste gebruik. */
const SESSION_DAYS = 90;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 32, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored?.startsWith('scrypt$')) {
    // Evenveel werk als een echte controle, zodat de tijd niet verraadt of het adres bestaat.
    await scrypt(password, randomBytes(16), 32, SCRYPT);
    return false;
  }
  const [, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, SCRYPT);
  return timingSafeEqual(actual, expected);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function newId(): string {
  return randomUUID();
}

/** Een nieuwe sessie. `prefix` gaat voor het token, zoals `demo.` voor de demo (zie `demo.ts`). */
export async function createSession(userId: string, prefix = ''): Promise<SchussSession> {
  const token = prefix + randomBytes(32).toString('base64url');
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${sha256(token)}, ${userId}, now() + make_interval(days => ${SESSION_DAYS}))`;
  return { token, userId };
}

/** Wie bij dit token hoort, of `null`. Verlengt de sessie hooguit één keer per dag. */
export async function userForToken(token: string): Promise<string | null> {
  const hash = sha256(token);
  const [row] = await sql<{ user_id: string; last_used_at: Date }[]>`
    SELECT s.user_id, s.last_used_at FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hash} AND s.expires_at > now() AND u.deleted_at IS NULL`;
  if (!row) return null;
  if (Date.now() - row.last_used_at.getTime() > 24 * 3600 * 1000) {
    await sql`
      UPDATE sessions SET last_used_at = now(), expires_at = now() + make_interval(days => ${SESSION_DAYS})
      WHERE token_hash = ${hash}`;
  }
  return row.user_id;
}

export async function deleteSession(token: string): Promise<void> {
  await sql`DELETE FROM sessions WHERE token_hash = ${sha256(token)}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function register(input: { name: string; email: string; password: string }): Promise<SchussSession> {
  if (input.password.length < SCHUSS_PASSWORD_MIN) throw fail(SCHUSS_ERROR.weakPassword);
  const email = normalizeEmail(input.email);
  const name = input.name.trim().replace(/\s+/g, ' ');
  const passwordHash = await hashPassword(input.password);
  const id = newId();
  const inserted = await sql`
    INSERT INTO users (id, name, email, password_hash) VALUES (${id}, ${name}, ${email}, ${passwordHash})
    ON CONFLICT (email) DO NOTHING
    RETURNING id`;
  if (inserted.length === 0) throw fail(SCHUSS_ERROR.emailTaken);
  return createSession(id);
}

export async function login(input: { email: string; password: string }): Promise<SchussSession> {
  const [user] = await sql<{ id: string; password_hash: string | null }[]>`
    SELECT id, password_hash FROM users WHERE email = ${normalizeEmail(input.email)} AND deleted_at IS NULL`;
  const ok = await verifyPassword(input.password, user?.password_hash ?? null);
  if (!user || !ok) throw fail(SCHUSS_ERROR.invalidCredentials);
  return createSession(user.id);
}

/**
 * Account verwijderen. De rij blijft, naamloos, zodat de potjes waarin je
 * speelde voor de anderen blijven kloppen; je naam, e-mail, wachtwoord en
 * sessies gaan weg, en je verdwijnt uit de ranglijsten.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      UPDATE users SET name = 'Verwijderde speler', email = NULL, password_hash = NULL, vtk_sub = NULL,
        deleted_at = now()
      WHERE id = ${userId}`;
    await tx`DELETE FROM sessions WHERE user_id = ${userId}`;
    await tx`DELETE FROM login_codes WHERE user_id = ${userId}`;
    // Open potjes van of met jou kunnen niet meer bevestigd worden zoals ze ingegeven zijn.
    await tx`
      UPDATE games SET status = 'cancelled', resolved_at = now()
      WHERE status = 'pending' AND id IN (SELECT game_id FROM game_players WHERE user_id = ${userId})`;
  });
}

/**
 * Een eenvoudige rem op inlogpogingen, per sleutel (IP en e-mailadres), in het
 * geheugen. Genoeg tegen wie wachtwoorden probeert te raden; draait de server
 * ooit met meerdere instanties, dan hoort dit in de database.
 */
const attempts = new Map<string, { count: number; reset: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function throttle(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) throw fail(SCHUSS_ERROR.rateLimited);
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.reset < now) attempts.delete(key);
}, WINDOW_MS).unref();
