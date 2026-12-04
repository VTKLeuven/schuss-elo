import { hashPassword, newId } from './auth.js';
import { sql } from './db.js';
import { rateGame } from './elo.js';
import { migrate } from './migrate.js';

/**
 * Schuss-Elo lokaal uitproberen: twaalf spelers over vier kringen, met een
 * veertigtal bevestigde potjes, zodat de ranglijst, de kringstand en het
 * verloop op een profiel iets te tonen hebben.
 *
 *   npm run seed:demo
 *
 * Inloggen met `demo1@schuss.local` tot `demo12@schuss.local`, wachtwoord
 * `schussdemo`. Opnieuw draaien begint opnieuw voor deze demospelers.
 *
 * Weigert alles behalve een lokale database: dit maakt accounts met een
 * wachtwoord dat in een bestand staat.
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'db']);

const PLAYERS: [string, string][] = [
  ['Lotte Peeters', 'vtk'],
  ['Wout Janssens', 'vtk'],
  ['Fien Maes', 'vtk'],
  ['Arne Claes', 'vtk'],
  ['Noor Wouters', 'medica'],
  ['Jens Goossens', 'medica'],
  ['Marie De Smet', 'medica'],
  ['Seppe Mertens', 'ekonomika'],
  ['Hanne Willems', 'ekonomika'],
  ['Ruben Dubois', 'ekonomika'],
  ['Elise Hermans', 'wina'],
  ['Thibault Lambert', 'wina'],
];

/** Hoe goed iemand "echt" is: bepaalt wie de gesimuleerde potjes wint. */
const SKILL = [1.4, 1.1, 0.9, 0.7, 1.3, 1.0, 0.8, 1.2, 0.9, 0.6, 1.0, 0.8];

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? '').hostname;
  if (!LOCAL_HOSTS.has(host)) {
    console.error(`Weigert: DATABASE_URL wijst naar "${host}", geen lokale database.`);
    process.exit(1);
  }
  await migrate();

  const password = await hashPassword('schussdemo');
  const ids: string[] = [];
  for (const [i, [name, kring]] of PLAYERS.entries()) {
    const email = `demo${i + 1}@schuss.local`;
    const [row] = await sql<{ id: string }[]>`
      INSERT INTO users (id, name, email, password_hash, kring_id, joined_at)
      VALUES (${newId()}, ${name}, ${email}, ${password}, ${`kring_${kring}`}, now() - interval '22 days')
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
        kring_id = EXCLUDED.kring_id, joined_at = EXCLUDED.joined_at, deleted_at = NULL
      RETURNING id`;
    ids.push(row.id);
  }

  await sql`DELETE FROM games WHERE id IN (SELECT game_id FROM game_players WHERE user_id IN ${sql(ids)})`;
  await sql`
    UPDATE users SET rating = 1000, peak_rating = 1000, games = 0, wins = 0, last_played_at = NULL
    WHERE id IN ${sql(ids)}`;

  // Veertig potjes over de laatste drie weken, met willekeurige teams.
  const random = seededRandom(42);
  const state = new Map(ids.map((id) => [id, { rating: 1000, peak: 1000, games: 0, wins: 0 }]));
  const start = Date.now() - 21 * 24 * 3600 * 1000;
  for (let g = 0; g < 40; g++) {
    const picks = [...ids.keys()].sort(() => random() - 0.5).slice(0, 4);
    const p1 = SKILL[picks[0]] + SKILL[picks[1]];
    const p2 = SKILL[picks[2]] + SKILL[picks[3]];
    const winnerTeam: 1 | 2 = random() < p1 / (p1 + p2) ? 1 : 2;
    const at = new Date(start + (g / 40) * 20 * 24 * 3600 * 1000);
    const players = picks.map((index, k) => ({
      id: ids[index],
      team: (k < 2 ? 1 : 2) as 1 | 2,
      rating: state.get(ids[index])!.rating,
      games: state.get(ids[index])!.games,
    }));
    const results = rateGame(players, winnerTeam);

    const gameId = newId();
    await sql`
      INSERT INTO games (id, status, winner_team, created_by, played_at, created_at, expires_at, resolved_at)
      VALUES (${gameId}, 'verified', ${winnerTeam}, ${players[0].id}, ${at}, ${at},
        ${new Date(at.getTime() + 7 * 24 * 3600 * 1000)}, ${new Date(at.getTime() + 10 * 60_000)})`;
    for (const [k, p] of players.entries()) {
      // De vierde zegt niets: drie van de vier volstaat.
      await sql`
        INSERT INTO game_players (game_id, user_id, team, approval, responded_at, rating_before, rating_after)
        VALUES (${gameId}, ${p.id}, ${p.team}, ${k === 3 ? 'pending' : 'approved'}, ${k === 3 ? null : at},
          ${results[k].before}, ${results[k].after})`;
    }
    for (const [k, r] of results.entries()) {
      const s = state.get(r.id)!;
      s.rating = r.after;
      s.peak = Math.max(s.peak, r.after);
      s.games += 1;
      if (players[k].team === winnerTeam) s.wins += 1;
    }
  }

  for (const [id, s] of state) {
    await sql`
      UPDATE users SET rating = ${s.rating}, peak_rating = ${s.peak}, games = ${s.games}, wins = ${s.wins},
        coins = ${s.wins * 10 + (s.games - s.wins) * 2}, last_played_at = now()
      WHERE id = ${id}`;
  }
  console.log("Demo klaar: demo1@schuss.local tot demo12@schuss.local, wachtwoord 'schussdemo'.");
}

main()
  .then(() => sql.end())
  .catch(async (error) => {
    console.error(error);
    await sql.end();
    process.exit(1);
  });
