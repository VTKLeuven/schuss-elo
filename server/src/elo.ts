/**
 * De Elo van Schuss: twee tegen twee.
 *
 * Een team speelt met het gemiddelde van zijn twee spelers. De verwachte score
 * is de gewone Elo-formule op die gemiddelden; elke speler wint of verliest
 * `K * (uitslag - verwachting)`, met zijn eigen K. Een nieuwe speler heeft een
 * grote K, zodat hij snel op zijn plaats staat, en wie veel gespeeld heeft een
 * kleine, zodat één toevalstreffer niet alles omgooit.
 *
 * Gevolg van die eigen K: de som over de vier spelers is niet altijd nul. Dat is
 * gewild (het is wat schaakbonden ook doen met voorlopige ratings), en de
 * gemiddelde Elo blijft er in de praktijk dicht bij de start door.
 *
 * Puur, zonder database, zodat `test/schussElo.test.ts` het kan nagaan.
 */

/** Het verschil waarbij het sterkere team tien keer meer kans heeft. */
const SCALE = 400;

/** K volgens het aantal bevestigde potjes dat iemand al had. */
export function kFactor(gamesPlayed: number): number {
  if (gamesPlayed < 10) return 40;
  if (gamesPlayed < 30) return 28;
  return 20;
}

/** Kans dat een team met `own` wint van een team met `opponent`. */
export function expectedScore(own: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - own) / SCALE));
}

export type EloPlayer = { id: string; team: 1 | 2; rating: number; games: number };

export type EloResult = { id: string; before: number; after: number; delta: number };

/** De nieuwe rating van elk van de vier spelers, in de volgorde waarin ze binnenkwamen. */
export function rateGame(players: EloPlayer[], winnerTeam: 1 | 2): EloResult[] {
  const team = (t: 1 | 2) => players.filter((p) => p.team === t);
  const average = (list: EloPlayer[]) => list.reduce((sum, p) => sum + p.rating, 0) / list.length;
  const t1 = team(1);
  const t2 = team(2);
  if (t1.length === 0 || t2.length === 0) throw new Error("Elk team heeft minstens één speler nodig.");

  const rating = { 1: average(t1), 2: average(t2) } as const;

  return players.map((p) => {
    const other = p.team === 1 ? 2 : 1;
    const expected = expectedScore(rating[p.team], rating[other]);
    const actual = p.team === winnerTeam ? 1 : 0;
    const delta = kFactor(p.games) * (actual - expected);
    return { id: p.id, before: p.rating, after: p.rating + delta, delta };
  });
}

/** Twee letters voor op de kroonkurk: voornaam en achternaam, of de eerste twee. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
