import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sql } from './db.js';

/**
 * Past de SQL-bestanden in `migrations/` toe die nog niet gedraaid hebben, in
 * volgorde van naam, elk in een eigen transactie. Bewust geen ORM: het schema
 * is klein, en zo is wat er in de database staat precies wat er in die
 * bestanden staat. Een migratie die al draaide, wijzig je niet; je voegt er een
 * nieuwe aan toe.
 */
export async function migrate(log = console.log): Promise<void> {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  const dir = fileURLToPath(new URL('../migrations', import.meta.url));
  const done = new Set((await sql<{ name: string }[]>`SELECT name FROM schema_migrations`).map((r) => r.name));
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    const body = readFileSync(join(dir, file), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
    });
    log(`migratie toegepast: ${file}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  migrate()
    .then(() => sql.end())
    .catch(async (error) => {
      console.error(error);
      await sql.end();
      process.exit(1);
    });
}
