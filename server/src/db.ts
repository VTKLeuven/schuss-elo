import postgres from 'postgres';

/**
 * De verbinding met Postgres. `DATABASE_URL` uit de omgeving (of `.env` in deze
 * map); zie `.env.example`.
 */
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL ontbreekt. Kopieer .env.example naar .env.');

export const sql = postgres(url, {
  max: Number(process.env.DATABASE_POOL ?? 10),
  // Tijdstempels als Date, getallen als getal: wat de code verwacht.
  types: { bigint: postgres.BigInt },
  onnotice: () => undefined,
});

export type Sql = typeof sql;
