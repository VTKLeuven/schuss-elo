import { createSession, newId } from './auth.js';
import { SCHUSS_GAME_DAYS, type SchussCreateGameResult, type SchussSession } from './contract.js';
import { inDemo, sql } from './db.js';
import { rateGame } from './elo.js';
import { migrate } from './migrate.js';
import { getGame, voteGame } from './service.js';

/**
 * De demo: een account om de app te tonen (aan Apple's reviewer, of aan wie
 * wil kijken) zonder de echte ranglijst te raken.
 *
 *   e-mail     demo@schuss.vtk.be
 *   wachtwoord demo
 *
 * Wie zo inlogt, belandt in een aparte wereld: het schema `demo` in dezelfde
 * database, met dezelfde tabellen en nagemaakte spelers, potjes en kringen.
 * Een demosessie herken je aan haar token (`demo.…`); elke aanvraag ermee loopt
 * in die wereld (`inDemo` in `db.ts`). Niets wat daar gebeurt, is te zien voor
 * echte spelers, en omgekeerd.
 *
 * De demowereld begint opnieuw wanneer iemand inlogt en ze ouder is dan
 * `FRESH_HOURS`, of wanneer het demo-account verwijderd werd. In de demo
 * bevestigen de medespelers een nieuw potje meteen, zodat je de Elo ziet
 * bewegen zonder drie vrienden.
 */

export const DEMO_EMAIL = 'demo@schuss.vtk.be';
const DEMO_PASSWORD = 'demo';
const TOKEN_PREFIX = 'demo.';
const FRESH_HOURS = 6;

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export function isDemoLogin(email: string, password: string): boolean {
  return email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD;
}

export function isDemoToken(token: string): boolean {
  return token.startsWith(TOKEN_PREFIX);
}

/** Het schema `demo` aanmaken en bijwerken met dezelfde migraties als de echte wereld. */
export async function prepareDemo(): Promise<void> {
  await sql`CREATE SCHEMA IF NOT EXISTS demo`;
  await inDemo(() => migrate(() => undefined));
}

let resetting: Promise<string> | null = null;

/** Inloggen als demo: de wereld zo nodig opnieuw, dan een demosessie. */
export async function demoLogin(now = new Date()): Promise<SchussSession> {
  return inDemo(async () => {
    const [me] = await sql<{ id: string; created_at: Date }[]>`
      SELECT id, created_at FROM users WHERE email = ${DEMO_EMAIL} AND deleted_at IS NULL`;
    let userId = me?.id;
    if (!me || now.getTime() - me.created_at.getTime() > FRESH_HOURS * HOUR) {
      // Twee die tegelijk inloggen, krijgen dezelfde nieuwe wereld.
      resetting ??= resetDemo(now).finally(() => {
        resetting = null;
      });
      userId = await resetting;
    }
    return createSession(userId!, TOKEN_PREFIX);
  });
}

/**
 * In de demo bevestigen twee medespelers een nieuw potje meteen, zodat het
 * telt. Enkel aanroepen binnen een demoaanvraag.
 */
export async function demoConfirm(userId: string, result: SchussCreateGameResult): Promise<SchussCreateGameResult> {
  if (result.merged || result.game.status !== 'pending') return result;
  const others = result.game.players.filter((p) => p.userId !== userId && p.approval === 'pending').slice(0, 2);
  for (const p of others) await voteGame(p.userId, result.game.id, true);
  return { game: await getGame(userId, result.game.id), merged: false };
}

// -----------------------------------------------------------------------------
// De demowereld vullen
// -----------------------------------------------------------------------------

/** Naam, kring en hoe goed iemand "echt" is (bepaalt wie de nagemaakte potjes wint). */
const PLAYERS: [string, string, number][] = [
  ['Lotte Peeters', 'vtk', 1.4],
  ['Wout Janssens', 'vtk', 1.1],
  ['Fien Maes', 'vtk', 0.9],
  ['Arne Claes', 'vtk', 0.7],
  ['Noor Wouters', 'medica', 1.3],
  ['Jens Goossens', 'medica', 1.0],
  ['Marie De Smet', 'medica', 0.8],
  ['Seppe Mertens', 'ekonomika', 1.2],
  ['Hanne Willems', 'ekonomika', 0.9],
  ['Ruben Dubois', 'ekonomika', 0.6],
  ['Elise Hermans', 'wina', 1.0],
  ['Thibault Lambert', 'wina', 0.8],
  ['Jana Verstraeten', 'apolloon', 1.1],
  ['Lucas Desmet', 'apolloon', 0.9],
  ['Ines Vermeulen', 'lbk', 1.2],
  ['Bram Van den Broeck', 'lbk', 0.7],
];
const ME: [string, string, number] = ['Demo Speler', 'vtk', 1.5];

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

/** Alles in de demowereld weg en opnieuw: spelers, een maand potjes, en open potjes voor de demospeler. */
async function resetDemo(now: Date): Promise<string> {
  const random = seededRandom(3);
  const ids: string[] = [];

  await sql.begin(async (tx) => {
    await tx`TRUNCATE game_players, games, sessions, login_codes, oauth_states, user_mats, users CASCADE`;
    await tx`DELETE FROM kringen WHERE created_by IS NOT NULL`;

    const everyone = [ME, ...PLAYERS];
    for (const [i, [name, kring]] of everyone.entries()) {
      const id = newId();
      ids.push(id);
      const created = i === 0 ? now : new Date(now.getTime() - 35 * DAY);
      await tx`
        INSERT INTO users (id, name, email, password_hash, kring_id, joined_at, created_at)
        VALUES (${id}, ${name}, ${i === 0 ? DEMO_EMAIL : null}, NULL, ${`kring_${kring}`},
          ${new Date(now.getTime() - 35 * DAY)}, ${created})`;
    }
    const skill = everyone.map(([, , s]) => s);

    // Zeventig bevestigde potjes over de laatste vier weken; de demospeler zit in ongeveer een derde.
    const state = ids.map(() => ({ rating: 1000, peak: 1000, games: 0, wins: 0, last: null as Date | null }));
    const start = now.getTime() - 28 * DAY;
    const total = 70;
    for (let g = 0; g < total; g++) {
      const pool = [...ids.keys()].slice(1).sort(() => random() - 0.5);
      const picks = random() < 0.35 ? [0, ...pool.slice(0, 3)] : pool.slice(0, 4);
      // Het team van de demospeler staat niet altijd eerst.
      if (random() < 0.5) picks.reverse();
      const p1 = skill[picks[0]] + skill[picks[1]];
      const p2 = skill[picks[2]] + skill[picks[3]];
      const winnerTeam: 1 | 2 = random() < p1 / (p1 + p2) ? 1 : 2;
      // Tot een uur of drie geleden, 's avonds.
      const day = start + Math.floor((g / total) * 27) * DAY;
      const at = new Date(Math.min(day + (19 + random() * 4) * HOUR, now.getTime() - 3 * HOUR));
      const players = picks.map((index, k) => ({
        id: ids[index],
        team: (k < 2 ? 1 : 2) as 1 | 2,
        rating: state[index].rating,
        games: state[index].games,
      }));
      const results = rateGame(players, winnerTeam);

      const gameId = newId();
      await tx`
        INSERT INTO games (id, status, winner_team, created_by, played_at, created_at, expires_at, resolved_at)
        VALUES (${gameId}, 'verified', ${winnerTeam}, ${players[0].id}, ${at}, ${at},
          ${new Date(at.getTime() + SCHUSS_GAME_DAYS * DAY)}, ${new Date(at.getTime() + 20 * 60_000)})`;
      for (const [k, p] of players.entries()) {
        // De vierde zegt niets: drie van de vier volstaat.
        await tx`
          INSERT INTO game_players (game_id, user_id, team, approval, responded_at, rating_before, rating_after)
          VALUES (${gameId}, ${p.id}, ${p.team}, ${k === 3 ? 'pending' : 'approved'}, ${k === 3 ? null : at},
            ${results[k].before}, ${results[k].after})`;
      }
      for (const [k, index] of picks.entries()) {
        const s = state[index];
        s.rating = results[k].after;
        s.peak = Math.max(s.peak, s.rating);
        s.games += 1;
        if (players[k].team === winnerTeam) s.wins += 1;
        s.last = at;
      }
    }

    for (const [i, s] of state.entries()) {
      const coins = s.wins * 10 + (s.games - s.wins) * 2;
      await tx`
        UPDATE users SET rating = ${s.rating}, peak_rating = ${s.peak}, games = ${s.games}, wins = ${s.wins},
          coins = ${i === 0 ? Math.max(coins, 150) : coins}, last_played_at = ${s.last}
        WHERE id = ${ids[i]}`;
    }

    // Open potjes: twee die de demospeler nog moet bevestigen, en één van haarzelf dat op de anderen wacht.
    const open: { creator: number; team1: number[]; team2: number[]; winner: 1 | 2; ago: number; approved: number[] }[] = [
      { creator: 1, team1: [1, 0], team2: [5, 8], winner: 1, ago: 0.5, approved: [1, 5] },
      { creator: 13, team1: [13, 15], team2: [0, 3], winner: 1, ago: 2, approved: [13] },
      { creator: 0, team1: [0, 2], team2: [7, 11], winner: 2, ago: 5, approved: [0] },
    ];
    for (const o of open) {
      const at = new Date(now.getTime() - o.ago * HOUR);
      const gameId = newId();
      await tx`
        INSERT INTO games (id, status, winner_team, created_by, played_at, created_at, expires_at)
        VALUES (${gameId}, 'pending', ${o.winner}, ${ids[o.creator]}, ${at}, ${at},
          ${new Date(at.getTime() + SCHUSS_GAME_DAYS * DAY)})`;
      for (const [team, list] of [[1, o.team1], [2, o.team2]] as const) {
        for (const index of list) {
          const yes = o.approved.includes(index);
          await tx`
            INSERT INTO game_players (game_id, user_id, team, approval, responded_at)
            VALUES (${gameId}, ${ids[index]}, ${team}, ${yes ? 'approved' : 'pending'}, ${yes ? at : null})`;
        }
      }
    }
  });

  return ids[0];
}
