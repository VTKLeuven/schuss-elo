import { AsyncLocalStorage } from 'node:async_hooks';

import postgres from 'postgres';

/**
 * De verbinding met Postgres. `DATABASE_URL` uit de omgeving (of `.env` in deze
 * map); zie `.env.example`.
 *
 * Er zijn twee werelden in dezelfde database: de echte (schema `public`) en de
 * demo (schema `demo`, zie `demo.ts`). `sql` wijst naar de wereld van de
 * aanvraag die loopt: standaard de echte, binnen `inDemo` de demo. Zo werkt
 * alle code in `service.ts` en `auth.ts` in beide werelden zonder dat ze het
 * weet, en kan een demoaanvraag nooit aan de echte gegevens.
 */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL ontbreekt. Kopieer .env.example naar .env.');

const options = {
  // Tijdstempels als Date, getallen als getal: wat de code verwacht.
  types: { bigint: postgres.BigInt },
  onnotice: () => undefined,
};

const real = postgres(url, { ...options, max: Number(process.env.DATABASE_POOL ?? 10) });
// Enkel het schema `demo` op het zoekpad: een tabel die daar ontbreekt, geeft een fout in plaats van de echte.
const demo = postgres(url, { ...options, max: 3, connection: { search_path: 'demo' } });

export type Sql = typeof real;

const world = new AsyncLocalStorage<Sql>();
const active = (): Sql => world.getStore() ?? real;

export const sql: Sql = new Proxy(real, {
  apply: (_target, thisArg, args) => Reflect.apply(active(), thisArg, args),
  get: (_target, prop) => {
    const target = active();
    const value = Reflect.get(target, prop);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});

/** Voert `fn` uit in de demowereld. */
export function inDemo<T>(fn: () => Promise<T>): Promise<T> {
  return world.run(demo, fn);
}

/** Of de aanvraag die loopt in de demowereld zit. */
export function isDemo(): boolean {
  return world.getStore() === demo;
}

/** Beide verbindingen sluiten, bij het afsluiten van de server. */
export async function closeDb(timeout?: number): Promise<void> {
  await Promise.all([real.end({ timeout }), demo.end({ timeout })]);
}
