import { newId } from './auth.js';
import {
  SCHUSS_APPROVALS_NEEDED,
  SCHUSS_COINS_LOSS,
  SCHUSS_COINS_WIN,
  SCHUSS_DEFAULT_MAT,
  SCHUSS_ERROR,
  SCHUSS_GAME_DAYS,
  SCHUSS_KRING_MAT_PRICE,
  SCHUSS_KRING_TOP,
  SCHUSS_MATS,
  SCHUSS_MAX_GAMES_PER_DAY,
  SCHUSS_MAX_OPEN_GAMES,
  SCHUSS_MERGE_MINUTES,
  SCHUSS_REJECTIONS_TO_FAIL,
  SCHUSS_START_RATING,
  type SchussApproval,
  type SchussCreateGameInput,
  type SchussCreateGameResult,
  type SchussGame,
  type SchussGameList,
  type SchussGameStatus,
  type SchussHome,
  type SchussKring,
  type SchussKringStanding,
  type SchussKringWithCount,
  type SchussLeaderboard,
  type SchussMat,
  type SchussMe,
  type SchussPlayer,
  type SchussPlayerProfile,
  type SchussPlayerSearch,
  type SchussPlayerStats,
  type SchussRival,
  type SchussShop,
  type SchussTeam,
} from './contract.js';
import { sql } from './db.js';
import { initialsOf, rateGame } from './elo.js';
import { fail } from './errors.js';

/**
 * Schuss-Elo: potjes ingeven, bevestigen, en de Elo die daaruit volgt.
 *
 * Een potje is twee tegen twee. De indiener speelt zelf mee en telt meteen als
 * eerste bevestiging; zodra drie van de vier spelers "klopt" zeiden, wordt de
 * Elo toegepast. Twee keer "klopt niet" en het potje vervalt. Wie niet binnen
 * `SCHUSS_GAME_DAYS` reageert, laat het verlopen.
 *
 * De Elo wordt toegepast op het moment van bevestigen, met de ratings van dat
 * moment, en niet herrekend volgens `played_at`. Herrekenen zou betekenen dat
 * een laat bevestigd potje de rating van mensen die er niet bij waren achteraf
 * verschuift; zo staat elke wijziging die iemand ooit zag ook vast.
 */

// -----------------------------------------------------------------------------
// Vormen
// -----------------------------------------------------------------------------

type PlayerRow = {
  id: string;
  name: string;
  rating: number;
  peak_rating: number;
  games: number;
  wins: number;
  k_id: string | null;
  k_slug: string | null;
  k_name: string | null;
  k_color: string | null;
  k_color2: string | null;
};

/** De kolommen van een speler met zijn kring, voor na `SELECT`. Vereist `users u LEFT JOIN kringen k`. */
const PLAYER_COLUMNS = sql`
  u.id, u.name, u.rating, u.peak_rating, u.games, u.wins,
  k.id AS k_id, k.slug AS k_slug, k.name AS k_name, k.color AS k_color, k.color2 AS k_color2`;

/** Wie meedoet en zichtbaar is: een kring gekozen, en niet verwijderd. */
const VISIBLE = sql`u.deleted_at IS NULL AND u.joined_at IS NOT NULL`;

type KringColumns = { k_id: string | null; k_slug: string | null; k_name: string | null; k_color: string | null; k_color2: string | null };

function toKring(row: KringColumns): SchussKring | null {
  return row.k_id ? { id: row.k_id, slug: row.k_slug!, name: row.k_name!, color: row.k_color!, color2: row.k_color2! } : null;
}

function toPlayer(row: PlayerRow): SchussPlayer {
  return {
    userId: row.id,
    name: row.name,
    initials: initialsOf(row.name),
    rating: Math.round(row.rating),
    games: row.games,
    wins: row.wins,
    kring: toKring(row),
  };
}

function asTeam(value: number): SchussTeam {
  return value === 2 ? 2 : 1;
}

type GameRow = {
  id: string;
  status: SchussGameStatus;
  winner_team: number;
  created_by: string;
  creator_name: string;
  played_at: Date;
  created_at: Date;
  expires_at: Date;
  resolved_at: Date | null;
};

type GamePlayerRow = PlayerRow & {
  game_id: string;
  team: number;
  approval: SchussApproval;
  rating_before: number | null;
  rating_after: number | null;
};

function toGame(row: GameRow, playerRows: GamePlayerRow[], viewerId: string, now: Date): SchussGame {
  // Een potje dat nog op pending staat maar al verlopen is, toont de app als
  // verlopen; `expireStale` zet het later ook in de database recht.
  const status: SchussGameStatus = row.status === 'pending' && row.expires_at <= now ? 'expired' : row.status;

  const players = [...playerRows]
    .sort((a, b) => a.team - b.team || a.name.localeCompare(b.name, 'nl'))
    .map((p) => ({
      ...toPlayer(p),
      team: asTeam(p.team),
      approval: p.approval,
      ratingBefore: p.rating_before === null ? null : Math.round(p.rating_before),
      ratingAfter: p.rating_after === null ? null : Math.round(p.rating_after),
      delta: p.rating_before !== null && p.rating_after !== null ? Math.round(p.rating_after - p.rating_before) : null,
    }));

  const mine = players.find((p) => p.userId === viewerId) ?? null;
  const open = status === 'pending';
  const isCreator = row.created_by === viewerId;

  return {
    id: row.id,
    status,
    winnerTeam: asTeam(row.winner_team),
    playedAt: row.played_at.toISOString(),
    createdAt: row.created_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    resolvedAt: row.resolved_at?.toISOString() ?? null,
    createdBy: { userId: row.created_by, name: row.creator_name },
    players,
    approvals: players.filter((p) => p.approval === 'approved').length,
    rejections: players.filter((p) => p.approval === 'rejected').length,
    viewer: {
      team: mine?.team ?? null,
      approval: mine?.approval ?? null,
      canVote: open && mine !== null && !isCreator,
      canCancel: open && isCreator,
      won: mine ? mine.team === row.winner_team : null,
      delta: mine?.delta ?? null,
    },
  };
}

/** De potjes met deze ids, in deze volgorde, zoals `viewerId` ze ziet. */
async function gamesByIds(ids: string[], viewerId: string, now: Date): Promise<SchussGame[]> {
  if (ids.length === 0) return [];
  const [games, players] = await Promise.all([
    sql<GameRow[]>`
      SELECT g.*, cu.name AS creator_name FROM games g JOIN users cu ON cu.id = g.created_by
      WHERE g.id IN ${sql(ids)}`,
    sql<GamePlayerRow[]>`
      SELECT gp.game_id, gp.team, gp.approval, gp.rating_before, gp.rating_after, ${PLAYER_COLUMNS}
      FROM game_players gp JOIN users u ON u.id = gp.user_id LEFT JOIN kringen k ON k.id = u.kring_id
      WHERE gp.game_id IN ${sql(ids)}`,
  ]);
  const byGame = new Map<string, GamePlayerRow[]>();
  for (const p of players) byGame.set(p.game_id, [...(byGame.get(p.game_id) ?? []), p]);
  const byId = new Map(games.map((g) => [g.id, g]));
  return ids.flatMap((id) => {
    const g = byId.get(id);
    return g ? [toGame(g, byGame.get(id) ?? [], viewerId, now)] : [];
  });
}

export async function getGame(viewerId: string, gameId: string, now = new Date()): Promise<SchussGame> {
  const [game] = await gamesByIds([gameId], viewerId, now);
  if (!game) throw fail(SCHUSS_ERROR.gameNotFound);
  return game;
}

// -----------------------------------------------------------------------------
// Onderhoud
// -----------------------------------------------------------------------------

/** Zet open potjes waarvan de termijn voorbij is op verlopen. Goedkoop; draait bij het lezen. */
export async function expireStale(now: Date): Promise<void> {
  await sql`UPDATE games SET status = 'expired', resolved_at = ${now} WHERE status = 'pending' AND expires_at <= ${now}`;
}

// -----------------------------------------------------------------------------
// Ik, en mijn kring
// -----------------------------------------------------------------------------

/** Plaats in de ranglijst: één meer dan het aantal actieve spelers met een hogere Elo. */
async function rankOf(rating: number, games: number, kringId?: string): Promise<number | null> {
  if (games === 0) return null;
  const [{ count }] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM users u
    WHERE ${VISIBLE} AND u.games > 0 AND u.rating > ${rating}
      ${kringId ? sql`AND u.kring_id = ${kringId}` : sql``}`;
  return count + 1;
}

export async function schussMe(userId: string): Promise<SchussMe> {
  const [row] = await sql<(PlayerRow & { joined_at: Date | null; coins: number; mat: string })[]>`
    SELECT ${PLAYER_COLUMNS}, u.joined_at, u.coins, u.mat FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
    WHERE u.id = ${userId}`;
  if (!row) throw fail(SCHUSS_ERROR.unauthenticated);
  return {
    userId,
    name: row.name,
    initials: initialsOf(row.name),
    profile: row.joined_at
      ? {
          rating: Math.round(row.rating),
          peakRating: Math.round(row.peak_rating),
          games: row.games,
          wins: row.wins,
          rank: await rankOf(row.rating, row.games),
          kring: toKring(row),
          coins: row.coins,
          mat: await matById(row.mat),
        }
      : null,
  };
}

/** Meedoen, of van kring veranderen. `null` is "geen kring". */
export async function setKring(userId: string, kringId: string | null): Promise<SchussMe> {
  if (kringId) {
    const [exists] = await sql`SELECT 1 FROM kringen WHERE id = ${kringId}`;
    if (!exists) throw fail(SCHUSS_ERROR.unknownKring);
  }
  await sql`UPDATE users SET kring_id = ${kringId}, joined_at = coalesce(joined_at, now()) WHERE id = ${userId}`;
  return schussMe(userId);
}

/** Je naam wijzigen. */
export async function setName(userId: string, name: string): Promise<SchussMe> {
  await sql`UPDATE users SET name = ${name.trim().replace(/\s+/g, ' ')} WHERE id = ${userId}`;
  return schussMe(userId);
}

export async function listKringen(): Promise<SchussKringWithCount[]> {
  const rows = await sql<(SchussKring & { members: number })[]>`
    SELECT k.id, k.slug, k.name, k.color, k.color2,
      (SELECT count(*)::int FROM users u WHERE u.kring_id = k.id AND ${VISIBLE}) AS members
    FROM kringen k`;
  return rows
    .map((r) => ({ id: r.id, slug: r.slug, name: r.name, color: r.color, color2: r.color2, members: r.members }))
    .sort((a, b) => b.members - a.members || a.name.localeCompare(b.name, 'nl'));
}

/** De sleutel van een kringnaam: kleine letters, zonder accenten, met streepjes. */
export function kringSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Kleuren voor een kring die een speler zelf toevoegt; welke, volgt uit de naam. */
const KRING_COLORS = [
  '#E4572E', '#17BEBB', '#FFC914', '#76B041', '#2E86AB', '#A23B72',
  '#F18F01', '#C73E1D', '#3B1F2B', '#5F0F40', '#0F4C5C', '#9A031E',
];

function colorFor(slug: string): string {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return KRING_COLORS[hash % KRING_COLORS.length];
}

/** Een kring toevoegen. Bestaat ze al (zelfde sleutel), dan krijg je die terug. */
export async function createKring(userId: string, rawName: string): Promise<SchussKring> {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const slug = kringSlug(name);
  if (name.length < 2 || name.length > 40 || slug.length < 2) throw fail(SCHUSS_ERROR.invalidKringName);
  await sql`
    INSERT INTO kringen (id, slug, name, color, color2, created_by)
    VALUES (${`kring_${slug}`}, ${slug}, ${name}, ${colorFor(slug)}, '#F3F6EE', ${userId})
    ON CONFLICT (slug) DO NOTHING`;
  const [row] = await sql<SchussKring[]>`SELECT id, slug, name, color, color2 FROM kringen WHERE slug = ${slug}`;
  return row;
}

// -----------------------------------------------------------------------------
// Het beginscherm
// -----------------------------------------------------------------------------

export async function schussHome(userId: string, now = new Date()): Promise<SchussHome> {
  await expireStale(now);
  const me = await schussMe(userId);
  if (!me.profile) return { me, toApprove: [], waiting: [], recent: [], rematch: null };

  const [openIds, recentIds] = await Promise.all([
    sql<{ id: string }[]>`
      SELECT g.id FROM games g JOIN game_players gp ON gp.game_id = g.id
      WHERE gp.user_id = ${userId} AND g.status = 'pending'
      ORDER BY g.created_at DESC LIMIT 30`,
    sql<{ id: string }[]>`
      SELECT g.id FROM games g JOIN game_players gp ON gp.game_id = g.id
      WHERE gp.user_id = ${userId} AND g.status <> 'pending'
      ORDER BY g.resolved_at DESC NULLS LAST LIMIT 8`,
  ]);
  const [open, recent] = await Promise.all([
    gamesByIds(openIds.map((r) => r.id), userId, now),
    gamesByIds(recentIds.map((r) => r.id), userId, now),
  ]);
  const lastVerified = recent.find((g) => g.status === 'verified') ?? null;

  return {
    me,
    toApprove: open.filter((g) => g.viewer.approval === 'pending'),
    waiting: open.filter((g) => g.viewer.approval !== 'pending'),
    recent,
    rematch: lastVerified ? rematchOf(lastVerified) : null,
  };
}

function rematchOf(game: SchussGame): SchussHome['rematch'] {
  const strip = (p: SchussGame['players'][number]): SchussPlayer => ({
    userId: p.userId,
    name: p.name,
    initials: p.initials,
    rating: p.rating,
    games: p.games,
    wins: p.wins,
    kring: p.kring,
  });
  // De kijker staat altijd in team 1, zodat "wij" onderaan staat.
  const mineFirst = game.viewer.team === 2;
  const team1 = game.players.filter((p) => p.team === (mineFirst ? 2 : 1)).map(strip);
  const team2 = game.players.filter((p) => p.team === (mineFirst ? 1 : 2)).map(strip);
  // Een verwijderde speler kan niet meer meespelen.
  if ([...team1, ...team2].some((p) => p.name === 'Verwijderde speler')) return null;
  return { team1, team2 };
}

// -----------------------------------------------------------------------------
// Spelers zoeken
// -----------------------------------------------------------------------------

/**
 * Medespelers. Zonder zoekterm: wie het recentst met jou speelde, en daarna de
 * actiefste spelers van je kring. Met zoekterm: op naam, onder iedereen die
 * meedoet.
 */
export async function searchPlayers(userId: string, query: string): Promise<SchussPlayerSearch> {
  const words = query.trim().split(/\s+/).filter(Boolean).slice(0, 4);

  if (words.length > 0) {
    const rows = await sql<PlayerRow[]>`
      SELECT ${PLAYER_COLUMNS} FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
      WHERE ${VISIBLE} AND u.id <> ${userId}
        ${words.reduce((acc, w) => sql`${acc} AND u.name ILIKE ${'%' + w.replace(/[%_\\]/g, '\\$&') + '%'}`, sql``)}
      ORDER BY u.last_played_at DESC NULLS LAST, u.games DESC
      LIMIT 25`;
    return { players: rows.map(toPlayer) };
  }

  // Wie de laatste tijd met jou speelde, de recentste eerst.
  const recent = await sql<{ user_id: string }[]>`
    SELECT other.user_id, max(g.created_at) AS last
    FROM game_players mine
    JOIN games g ON g.id = mine.game_id AND g.status IN ('pending', 'verified')
    JOIN game_players other ON other.game_id = g.id AND other.user_id <> ${userId}
    WHERE mine.user_id = ${userId}
    GROUP BY other.user_id ORDER BY last DESC LIMIT 15`;
  const recentIds = recent.map((r) => r.user_id);

  const [me] = await sql<{ kring_id: string | null }[]>`SELECT kring_id FROM users WHERE id = ${userId}`;
  const fill = await sql<{ id: string }[]>`
    SELECT u.id FROM users u
    WHERE ${VISIBLE} AND u.id <> ${userId}
      ${recentIds.length ? sql`AND u.id NOT IN ${sql(recentIds)}` : sql``}
      ${me?.kring_id ? sql`AND u.kring_id = ${me.kring_id}` : sql``}
    ORDER BY u.last_played_at DESC NULLS LAST, u.created_at DESC
    LIMIT ${25 - recentIds.length}`;
  const ids = [...recentIds, ...fill.map((f) => f.id)];
  if (ids.length === 0) return { players: [] };

  const rows = await sql<PlayerRow[]>`
    SELECT ${PLAYER_COLUMNS} FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
    WHERE ${VISIBLE} AND u.id IN ${sql(ids)}`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return { players: ids.flatMap((id) => (byId.has(id) ? [toPlayer(byId.get(id)!)] : [])) };
}

// -----------------------------------------------------------------------------
// Een potje ingeven
// -----------------------------------------------------------------------------

const DAY_MS = 24 * 3600 * 1000;

function outcomeKey(winners: string[], losers: string[]): string {
  return `${[...winners].sort().join(',')}|${[...losers].sort().join(',')}`;
}

export async function createGame(userId: string, input: SchussCreateGameInput, now = new Date()): Promise<SchussCreateGameResult> {
  const ids = [...input.team1, ...input.team2];
  if (new Set(ids).size !== 4 || !ids.includes(userId)) throw fail(SCHUSS_ERROR.invalidPlayers);

  const playedAt = input.playedAt ? new Date(input.playedAt) : now;
  if (
    Number.isNaN(playedAt.getTime()) ||
    playedAt.getTime() < now.getTime() - SCHUSS_GAME_DAYS * DAY_MS ||
    playedAt.getTime() > now.getTime() + 5 * 60_000
  ) {
    throw fail(SCHUSS_ERROR.invalidDate);
  }

  // Iedereen moet meedoen: een kring gekozen, en een bestaand account.
  const visible = await sql<{ id: string }[]>`SELECT u.id FROM users u WHERE ${VISIBLE} AND u.id IN ${sql(ids)}`;
  if (!visible.some((v) => v.id === userId)) throw fail(SCHUSS_ERROR.profileRequired);
  if (visible.length !== 4) throw fail(SCHUSS_ERROR.invalidPlayers);

  await expireStale(now);

  // Gaf iemand anders dit potje net al in? Dan is dit een bevestiging.
  // (Dat telt niet mee voor de daglimiet: het is geen nieuw potje.)
  const winners = input.winnerTeam === 1 ? input.team1 : input.team2;
  const losers = input.winnerTeam === 1 ? input.team2 : input.team1;
  const candidates = await sql<{ id: string; winner_team: number; players: { user_id: string; team: number }[] }[]>`
    SELECT g.id, g.winner_team,
      (SELECT json_agg(json_build_object('user_id', gp.user_id, 'team', gp.team)) FROM game_players gp WHERE gp.game_id = g.id) AS players
    FROM games g
    WHERE g.status = 'pending' AND g.created_at >= ${new Date(now.getTime() - SCHUSS_MERGE_MINUTES * 60_000)}
      AND (SELECT count(*) FROM game_players gp WHERE gp.game_id = g.id AND gp.user_id IN ${sql(ids)}) = 4
    ORDER BY g.created_at DESC`;
  const wanted = outcomeKey(winners, losers);
  const twin = candidates.find(
    (c) =>
      outcomeKey(
        c.players.filter((p) => p.team === c.winner_team).map((p) => p.user_id),
        c.players.filter((p) => p.team !== c.winner_team).map((p) => p.user_id),
      ) === wanted,
  );
  if (twin) {
    const game = await voteGame(userId, twin.id, true, now, { allowCreator: true });
    return { game, merged: true };
  }

  // Hoogstens SCHUSS_MAX_GAMES_PER_DAY potjes per speler per dag, tegen Elo boeren.
  const busy = await sql<{ name: string; today: number }[]>`
    SELECT u.name, count(g.id)::int AS today
    FROM users u
    JOIN game_players gp ON gp.user_id = u.id
    JOIN games g ON g.id = gp.game_id AND g.status IN ('pending', 'verified')
      AND g.created_at >= (date_trunc('day', ${now}::timestamptz AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')
    WHERE u.id IN ${sql(ids)}
    GROUP BY u.id, u.name
    HAVING count(g.id) >= ${SCHUSS_MAX_GAMES_PER_DAY}`;
  if (busy.length > 0) {
    const who = busy.map((b) => b.name.split(' ')[0]).join(' en ');
    throw fail(
      SCHUSS_ERROR.tooManyToday,
      `${who} speelde vandaag al ${SCHUSS_MAX_GAMES_PER_DAY} potjes. Morgen mag er weer.`,
    );
  }

  const [{ open }] = await sql<{ open: number }[]>`
    SELECT count(*)::int AS open FROM games WHERE created_by = ${userId} AND status = 'pending'`;
  if (open >= SCHUSS_MAX_OPEN_GAMES) throw fail(SCHUSS_ERROR.tooManyOpen);

  const id = newId();
  await sql.begin(async (tx) => {
    await tx`
      INSERT INTO games (id, winner_team, created_by, played_at, created_at, expires_at)
      VALUES (${id}, ${input.winnerTeam}, ${userId}, ${playedAt}, ${now}, ${new Date(now.getTime() + SCHUSS_GAME_DAYS * DAY_MS)})`;
    const rows = [
      ...input.team1.map((uid) => ({ uid, team: 1 })),
      ...input.team2.map((uid) => ({ uid, team: 2 })),
    ];
    for (const r of rows) {
      const mine = r.uid === userId;
      await tx`
        INSERT INTO game_players (game_id, user_id, team, approval, responded_at)
        VALUES (${id}, ${r.uid}, ${r.team}, ${mine ? 'approved' : 'pending'}, ${mine ? now : null})`;
    }
  });
  return { game: await getGame(userId, id, now), merged: false };
}

// -----------------------------------------------------------------------------
// Bevestigen en intrekken
// -----------------------------------------------------------------------------

/**
 * "Klopt" of "klopt niet". Van stem veranderen mag zolang het potje open staat.
 *
 * Alles gebeurt in één transactie met het potje op slot (`FOR UPDATE`): twee
 * spelers die tegelijk op "klopt" drukken, mogen de Elo niet twee keer
 * toepassen. De vier spelers gaan ook op slot, in een vaste volgorde, zodat twee
 * potjes met een gedeelde speler elkaar niet in de weg zitten.
 */
export async function voteGame(
  userId: string,
  gameId: string,
  approve: boolean,
  now = new Date(),
  options: { allowCreator?: boolean } = {},
): Promise<SchussGame> {
  await sql.begin(async (tx) => {
    const [game] = await tx<{ status: string; winner_team: number; expires_at: Date; created_by: string }[]>`
      SELECT status, winner_team, expires_at, created_by FROM games WHERE id = ${gameId} FOR UPDATE`;
    if (!game) throw fail(SCHUSS_ERROR.gameNotFound);
    const players = await tx<{ user_id: string; team: number; approval: SchussApproval }[]>`
      SELECT user_id, team, approval FROM game_players WHERE game_id = ${gameId}`;

    const me = players.find((p) => p.user_id === userId);
    if (!me) throw fail(SCHUSS_ERROR.notAPlayer);
    if (game.status !== 'pending') throw fail(SCHUSS_ERROR.gameClosed);
    if (game.expires_at <= now) {
      await tx`UPDATE games SET status = 'expired', resolved_at = ${now} WHERE id = ${gameId}`;
      throw fail(SCHUSS_ERROR.gameClosed);
    }
    // De indiener zei al ja door het in te geven; wil hij terug, dan trekt hij het in.
    if (game.created_by === userId && !options.allowCreator) throw fail(SCHUSS_ERROR.notAPlayer);

    const approval: SchussApproval = approve ? 'approved' : 'rejected';
    await tx`
      UPDATE game_players SET approval = ${approval}, responded_at = ${now}
      WHERE game_id = ${gameId} AND user_id = ${userId}`;

    const votes = players.map((p) => (p.user_id === userId ? approval : p.approval));
    const approvals = votes.filter((v) => v === 'approved').length;
    const rejections = votes.filter((v) => v === 'rejected').length;

    if (rejections >= SCHUSS_REJECTIONS_TO_FAIL) {
      await tx`UPDATE games SET status = 'rejected', resolved_at = ${now} WHERE id = ${gameId}`;
      return;
    }
    if (approvals < SCHUSS_APPROVALS_NEEDED) return;

    // Bevestigd: de Elo toepassen.
    const ids = players.map((p) => p.user_id).sort();
    const ratings = await tx<{ id: string; rating: number; peak_rating: number; games: number }[]>`
      SELECT id, rating, peak_rating, games FROM users WHERE id IN ${tx(ids)} ORDER BY id FOR UPDATE`;
    const byId = new Map(ratings.map((r) => [r.id, r]));
    const winnerTeam = asTeam(game.winner_team);
    const results = rateGame(
      players.map((p) => ({
        id: p.user_id,
        team: asTeam(p.team),
        rating: byId.get(p.user_id)?.rating ?? SCHUSS_START_RATING,
        games: byId.get(p.user_id)?.games ?? 0,
      })),
      winnerTeam,
    );

    for (const r of results) {
      const won = players.find((p) => p.user_id === r.id)!.team === winnerTeam;
      await tx`
        UPDATE game_players SET rating_before = ${r.before}, rating_after = ${r.after}
        WHERE game_id = ${gameId} AND user_id = ${r.id}`;
      await tx`
        UPDATE users SET rating = ${r.after}, peak_rating = greatest(peak_rating, ${r.after}),
          games = games + 1, wins = wins + ${won ? 1 : 0}, last_played_at = ${now},
          coins = coins + ${won ? SCHUSS_COINS_WIN : SCHUSS_COINS_LOSS}
        WHERE id = ${r.id}`;
    }
    await tx`UPDATE games SET status = 'verified', resolved_at = ${now} WHERE id = ${gameId}`;
  });

  return getGame(userId, gameId, now);
}

/** De indiener trekt een open potje in. */
export async function cancelGame(userId: string, gameId: string, now = new Date()): Promise<SchussGame> {
  const [game] = await sql<{ created_by: string }[]>`SELECT created_by FROM games WHERE id = ${gameId}`;
  if (!game) throw fail(SCHUSS_ERROR.gameNotFound);
  if (game.created_by !== userId) throw fail(SCHUSS_ERROR.notCreator);
  const updated = await sql`
    UPDATE games SET status = 'cancelled', resolved_at = ${now}
    WHERE id = ${gameId} AND status = 'pending' AND expires_at > ${now} RETURNING id`;
  if (updated.length === 0) throw fail(SCHUSS_ERROR.gameClosed);
  return getGame(userId, gameId, now);
}

/** De potjes van een speler (standaard jezelf), nieuwste eerst, per bladzijde. */
export async function listGames(
  viewerId: string,
  options: { playerId?: string; cursor?: string; limit?: number },
  now = new Date(),
): Promise<SchussGameList> {
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  const playerId = options.playerId ?? viewerId;
  const cursor = options.cursor
    ? (await sql<{ created_at: Date; id: string }[]>`SELECT created_at, id FROM games WHERE id = ${options.cursor}`)[0]
    : undefined;

  const rows = await sql<{ id: string }[]>`
    SELECT g.id FROM games g JOIN game_players gp ON gp.game_id = g.id AND gp.user_id = ${playerId}
    WHERE TRUE
      ${playerId === viewerId ? sql`` : sql`AND g.status = 'verified'`}
      ${cursor ? sql`AND (g.created_at, g.id) < (${cursor.created_at}, ${cursor.id})` : sql``}
    ORDER BY g.created_at DESC, g.id DESC
    LIMIT ${limit + 1}`;
  const page = rows.slice(0, limit).map((r) => r.id);
  return {
    games: await gamesByIds(page, viewerId, now),
    nextCursor: rows.length > limit ? page[page.length - 1] : null,
  };
}

// -----------------------------------------------------------------------------
// Ranglijsten
// -----------------------------------------------------------------------------

export async function leaderboard(viewerId: string, options: { kringSlug?: string; limit?: number }): Promise<SchussLeaderboard> {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 200);
  let kring: SchussKring | null = null;
  if (options.kringSlug) {
    [kring] = await sql<SchussKring[]>`SELECT id, slug, name, color, color2 FROM kringen WHERE slug = ${options.kringSlug}`;
    if (!kring) throw fail(SCHUSS_ERROR.unknownKring);
  }
  const filter = sql`${VISIBLE} AND u.games > 0 ${kring ? sql`AND u.kring_id = ${kring.id}` : sql``}`;

  const [rows, [{ total }], [mine]] = await Promise.all([
    sql<PlayerRow[]>`
      SELECT ${PLAYER_COLUMNS} FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
      WHERE ${filter} ORDER BY u.rating DESC, u.games DESC, u.id LIMIT ${limit}`,
    sql<{ total: number }[]>`SELECT count(*)::int AS total FROM users u WHERE ${filter}`,
    sql<PlayerRow[]>`
      SELECT ${PLAYER_COLUMNS} FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
      WHERE u.id = ${viewerId} AND ${filter}`,
  ]);

  // Gelijke Elo, gelijke plaats.
  let rank = 0;
  let previous: number | null = null;
  const entries = rows.map((r, i) => {
    if (previous === null || r.rating < previous) rank = i + 1;
    previous = r.rating;
    return { rank, player: toPlayer(r) };
  });

  const me = mine
    ? (entries.find((e) => e.player.userId === viewerId) ?? {
        rank: (await rankOf(mine.rating, mine.games, kring?.id))!,
        player: toPlayer(mine),
      })
    : null;

  return { kring, entries, me, total };
}

/** De kringen naast elkaar: gemiddelde Elo van hun beste `SCHUSS_KRING_TOP` spelers. */
export async function kringStandings(): Promise<SchussKringStanding[]> {
  const kringen = await listKringen();
  const players = await sql<PlayerRow[]>`
    SELECT ${PLAYER_COLUMNS} FROM users u JOIN kringen k ON k.id = u.kring_id
    WHERE ${VISIBLE} AND u.games > 0 ORDER BY u.rating DESC`;

  const byKring = new Map<string, PlayerRow[]>();
  for (const p of players) byKring.set(p.k_id!, [...(byKring.get(p.k_id!) ?? []), p]);

  return kringen
    .map((k) => {
      const list = byKring.get(k.id) ?? [];
      const top = list.slice(0, SCHUSS_KRING_TOP);
      return {
        kring: { id: k.id, slug: k.slug, name: k.name, color: k.color, color2: k.color2 },
        members: k.members,
        activePlayers: list.length,
        rating: top.length ? Math.round(top.reduce((s, p) => s + p.rating, 0) / top.length) : 0,
        best: list[0] ? toPlayer(list[0]) : null,
      };
    })
    // Een kring zonder actieve spelers staat onderaan, op naam.
    .sort(
      (a, b) =>
        Number(b.activePlayers > 0) - Number(a.activePlayers > 0) ||
        b.rating - a.rating ||
        b.members - a.members ||
        a.kring.name.localeCompare(b.kring.name, 'nl'),
    )
    .map((s, i) => ({ rank: i + 1, ...s }));
}

// -----------------------------------------------------------------------------
// Een speler
// -----------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function playerProfile(viewerId: string, playerId: string, now = new Date()): Promise<SchussPlayerProfile> {
  if (!UUID.test(playerId)) throw fail(SCHUSS_ERROR.playerNotFound);
  const [row] = await sql<(PlayerRow & { joined_at: Date; mat: string })[]>`
    SELECT ${PLAYER_COLUMNS}, u.joined_at, u.mat FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
    WHERE u.id = ${playerId} AND ${VISIBLE}`;
  if (!row) throw fail(SCHUSS_ERROR.playerNotFound);

  const [history, recent, rank, stats, mat] = await Promise.all([
    sql<{ rating_after: number; resolved_at: Date }[]>`
      SELECT gp.rating_after, g.resolved_at FROM game_players gp JOIN games g ON g.id = gp.game_id
      WHERE gp.user_id = ${playerId} AND g.status = 'verified' AND gp.rating_after IS NOT NULL
      ORDER BY g.resolved_at DESC LIMIT 100`,
    listGames(viewerId, { playerId, limit: 10 }, now),
    rankOf(row.rating, row.games),
    playerStats(playerId, now),
    matById(row.mat),
  ]);

  const points = [...history].reverse().map((h) => ({ at: h.resolved_at.toISOString(), rating: Math.round(h.rating_after) }));
  // Het eerste punt is de start, tenzij de geschiedenis ingekort is.
  const start = history.length < 100 ? [{ at: row.joined_at.toISOString(), rating: SCHUSS_START_RATING }] : [];

  return {
    player: toPlayer(row),
    peakRating: Math.round(row.peak_rating),
    rank,
    history: [...start, ...points],
    recent: recent.games,
    stats,
    mat,
  };
}

// -----------------------------------------------------------------------------
// Statistieken
// -----------------------------------------------------------------------------

type StatRow = {
  game_id: string;
  team: number;
  winner_team: number;
  rating_before: number;
  rating_after: number;
  resolved_at: Date;
  others: { user_id: string; team: number; rating_before: number | null }[];
};

/** Alles over iemands bevestigde potjes: reeksen, de laatste week, partners en tegenstanders. */
async function playerStats(playerId: string, now: Date): Promise<SchussPlayerStats> {
  const rows = await sql<StatRow[]>`
    SELECT g.id AS game_id, gp.team, g.winner_team, gp.rating_before, gp.rating_after, g.resolved_at,
      (SELECT json_agg(json_build_object('user_id', o.user_id, 'team', o.team, 'rating_before', o.rating_before))
       FROM game_players o WHERE o.game_id = g.id AND o.user_id <> ${playerId}) AS others
    FROM game_players gp JOIN games g ON g.id = gp.game_id
    WHERE gp.user_id = ${playerId} AND g.status = 'verified' AND gp.rating_after IS NOT NULL
    ORDER BY g.resolved_at ASC`;

  let streak: SchussPlayerStats['streak'] = null;
  let longestWinStreak = 0;
  let run = 0;
  let lowest = SCHUSS_START_RATING;
  let bestGame: SchussPlayerStats['bestGame'] = null;
  const week = { games: 0, wins: 0, delta: 0 };
  const weekAgo = now.getTime() - 7 * DAY_MS;
  let opponentSum = 0;
  let opponentCount = 0;
  const partners = new Map<string, { games: number; wins: number }>();
  const opponents = new Map<string, { games: number; wins: number }>();

  for (const r of rows) {
    const won = r.team === r.winner_team;
    const delta = r.rating_after - r.rating_before;
    streak = streak && streak.won === won ? { won, length: streak.length + 1 } : { won, length: 1 };
    run = won ? run + 1 : 0;
    longestWinStreak = Math.max(longestWinStreak, run);
    lowest = Math.min(lowest, r.rating_after);
    if (!bestGame || delta > bestGame.delta) bestGame = { gameId: r.game_id, delta, at: r.resolved_at.toISOString() };
    if (r.resolved_at.getTime() >= weekAgo) {
      week.games += 1;
      week.wins += won ? 1 : 0;
      week.delta += delta;
    }
    for (const o of r.others ?? []) {
      const book = o.team === r.team ? partners : opponents;
      const entry = book.get(o.user_id) ?? { games: 0, wins: 0 };
      entry.games += 1;
      entry.wins += won ? 1 : 0;
      book.set(o.user_id, entry);
      if (o.team !== r.team && o.rating_before !== null) {
        opponentSum += o.rating_before;
        opponentCount += 1;
      }
    }
  }

  const ids = [...new Set([...partners.keys(), ...opponents.keys()])];
  const people = ids.length
    ? await sql<PlayerRow[]>`
        SELECT ${PLAYER_COLUMNS} FROM users u LEFT JOIN kringen k ON k.id = u.kring_id
        WHERE u.id IN ${sql(ids)} AND ${VISIBLE}`
    : [];
  const byId = new Map(people.map((p) => [p.id, toPlayer(p)]));
  const rivals = (book: Map<string, { games: number; wins: number }>): SchussRival[] =>
    [...book.entries()].flatMap(([id, v]) => {
      const player = byId.get(id);
      return player ? [{ player, games: v.games, wins: v.wins }] : [];
    });

  const partnerList = rivals(partners);
  const opponentList = rivals(opponents);
  const pick = <T>(list: T[], score: (x: T) => number) =>
    list.reduce<T | null>((best, x) => (best === null || score(x) > score(best) ? x : best), null);

  const bestPartner = pick(
    partnerList.filter((p) => p.games >= 3),
    (p) => p.wins / p.games + p.games / 1000,
  );
  const nemesis = pick(
    opponentList.filter((o) => o.games - o.wins >= 2),
    (o) => o.games - o.wins + (1 - o.wins / o.games) / 10,
  );
  const favouriteVictim = pick(
    opponentList.filter((o) => o.wins >= 2),
    (o) => o.wins + o.wins / o.games / 10,
  );

  return {
    streak,
    longestWinStreak,
    lowestRating: Math.round(lowest),
    week: { ...week, delta: Math.round(week.delta) },
    bestGame: bestGame && bestGame.delta > 0 ? { ...bestGame, delta: Math.round(bestGame.delta) } : null,
    averageOpponent: opponentCount ? Math.round(opponentSum / opponentCount) : null,
    partners: [...partnerList].sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 3),
    bestPartner,
    nemesis,
    favouriteVictim,
  };
}

// -----------------------------------------------------------------------------
// Shop
// -----------------------------------------------------------------------------

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

/** Een kringmat: de donkerste kringkleur als plank, de lichtste als vliegers, het schild in het midden. */
export function kringMat(kring: SchussKring): SchussMat {
  // VTK heeft een eigen mat, zoals die in 't Elixir ligt: wit op antraciet, met het logo op de vliegers.
  if (kring.slug === 'vtk') {
    const board = '#2B2C30';
    return { id: `kring:${kring.id}`, name: "'t Elixir-mat", board, kite: '#EEEBE4', ink: board, kring, stop: '#D9D6CF', logo: 'elixir' };
  }
  const [dark, light] = luminance(kring.color) <= luminance(kring.color2) ? [kring.color, kring.color2] : [kring.color2, kring.color];
  const board = luminance(dark) > 0.08 ? darken(dark, 0.55) : dark;
  const kite = luminance(light) - luminance(board) < 0.25 ? '#F3F6EE' : light;
  return { id: `kring:${kring.id}`, name: `${kring.name}-mat`, board, kite, ink: board, kring };
}

const defaultMat = SCHUSS_MATS.find((m) => m.id === SCHUSS_DEFAULT_MAT)!;

function plainMat(m: (typeof SCHUSS_MATS)[number]): SchussMat {
  return { id: m.id, name: m.name, board: m.board, kite: m.kite, ink: m.ink, kring: null };
}

async function matById(id: string): Promise<SchussMat> {
  if (id.startsWith('kring:')) {
    const [kring] = await sql<SchussKring[]>`SELECT id, slug, name, color, color2 FROM kringen WHERE id = ${id.slice(6)}`;
    if (kring) return kringMat(kring);
  }
  return plainMat(SCHUSS_MATS.find((m) => m.id === id) ?? defaultMat);
}

export async function shop(userId: string): Promise<SchussShop> {
  const [[me], owned] = await Promise.all([
    sql<{ coins: number; mat: string; kring_id: string | null }[]>`SELECT coins, mat, kring_id FROM users WHERE id = ${userId}`,
    sql<{ mat_id: string }[]>`SELECT mat_id FROM user_mats WHERE user_id = ${userId}`,
  ]);
  const has = new Set(owned.map((o) => o.mat_id));
  // Je eigen kringmat, en de kringmatten die je ooit kocht (ook als je van kring veranderde).
  const kringIds = [
    ...new Set([...(me.kring_id ? [me.kring_id] : []), ...[...has].filter((id) => id.startsWith('kring:')).map((id) => id.slice(6))]),
  ];
  const kringen = kringIds.length
    ? await sql<SchussKring[]>`SELECT id, slug, name, color, color2 FROM kringen WHERE id IN ${sql(kringIds)}`
    : [];
  const kringItems = kringIds.flatMap((id) => {
    const k = kringen.find((x) => x.id === id);
    return k ? [{ ...kringMat(k), price: SCHUSS_KRING_MAT_PRICE }] : [];
  });

  const items = [...kringItems, ...SCHUSS_MATS.map((m) => ({ ...plainMat(m), price: m.price }))].map((m) => ({
    ...m,
    owned: m.price === 0 || has.has(m.id),
    equipped: m.id === me.mat,
  }));
  return { coins: me.coins, items };
}

/** Een mat kopen; je gebruikt ze meteen. */
export async function buyMat(userId: string, matId: string): Promise<SchussShop> {
  const current = await shop(userId);
  const item = current.items.find((i) => i.id === matId);
  if (!item) throw fail(SCHUSS_ERROR.unknownItem);
  if (!item.owned) {
    await sql.begin(async (tx) => {
      const paid = await tx`
        UPDATE users SET coins = coins - ${item.price}, mat = ${matId}
        WHERE id = ${userId} AND coins >= ${item.price} RETURNING id`;
      if (paid.length === 0) throw fail(SCHUSS_ERROR.notEnoughCoins);
      await tx`INSERT INTO user_mats (user_id, mat_id, price) VALUES (${userId}, ${matId}, ${item.price})`;
    });
  } else {
    await sql`UPDATE users SET mat = ${matId} WHERE id = ${userId}`;
  }
  return shop(userId);
}

/** Een mat die je al hebt, gebruiken. */
export async function useMat(userId: string, matId: string): Promise<SchussShop> {
  const current = await shop(userId);
  const item = current.items.find((i) => i.id === matId);
  if (!item) throw fail(SCHUSS_ERROR.unknownItem);
  if (!item.owned) throw fail(SCHUSS_ERROR.notOwned);
  await sql`UPDATE users SET mat = ${matId} WHERE id = ${userId}`;
  return shop(userId);
}
