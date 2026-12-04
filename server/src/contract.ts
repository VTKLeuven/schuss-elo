/**
 * Het contract tussen de server en de app: de vormen die over de lijn gaan, en
 * de constanten die beide kanten kennen.
 *
 * Eén bestand voor allebei. De server gebruikt het hier; de app importeert het
 * rechtstreeks (`src/api/contract.ts` in de app wijst hierheen). Daarom: geen
 * imports, geen servercode, enkel types en constanten.
 *
 * Een geïnstalleerde app kan ouder zijn dan de server: voeg velden toe, maar
 * hernoem of verwijder er geen zonder dat de app mee is.
 */

/** Elke nieuwe speler begint hier. */
export const SCHUSS_START_RATING = 1000;
/** Zoveel van de vier spelers moeten "klopt" zeggen voor een potje telt. */
export const SCHUSS_APPROVALS_NEEDED = 3;
/** Zoveel "klopt niet" en drie keer ja kan niet meer: het potje vervalt. */
export const SCHUSS_REJECTIONS_TO_FAIL = 2;
/** Zolang kan een potje bevestigd worden. */
export const SCHUSS_GAME_DAYS = 7;
/** Zoveel potjes mag je tegelijk ter bevestiging hebben openstaan. */
export const SCHUSS_MAX_OPEN_GAMES = 10;
/**
 * Geven twee spelers binnen dit venster hetzelfde potje in (dezelfde vier,
 * dezelfde winnaars), dan is de tweede een bevestiging van de eerste en geen
 * tweede potje. Zo kost het geen extra werk wanneer beide teams het ingeven.
 */
export const SCHUSS_MERGE_MINUTES = 30;

/** Foutcodes die de app kent. De app beslist op de code, niet op de tekst. */
export const SCHUSS_ERROR = {
  unauthenticated: "UNAUTHENTICATED",
  invalidRequest: "INVALID_REQUEST",
  notFound: "NOT_FOUND",
  rateLimited: "RATE_LIMITED",
  serverError: "SERVER_ERROR",
  invalidCredentials: "INVALID_CREDENTIALS",
  emailTaken: "EMAIL_TAKEN",
  weakPassword: "WEAK_PASSWORD",
  vtkUnavailable: "VTK_UNAVAILABLE",
  invalidLoginCode: "INVALID_LOGIN_CODE",
  profileRequired: "SCHUSS_PROFILE_REQUIRED",
  invalidPlayers: "SCHUSS_INVALID_PLAYERS",
  invalidDate: "SCHUSS_INVALID_DATE",
  notAPlayer: "SCHUSS_NOT_A_PLAYER",
  notCreator: "SCHUSS_NOT_CREATOR",
  gameNotFound: "SCHUSS_GAME_NOT_FOUND",
  playerNotFound: "SCHUSS_PLAYER_NOT_FOUND",
  gameClosed: "SCHUSS_GAME_CLOSED",
  tooManyOpen: "SCHUSS_TOO_MANY_OPEN",
  unknownKring: "SCHUSS_UNKNOWN_KRING",
  invalidKringName: "SCHUSS_INVALID_KRING_NAME",
} as const;

export type SchussErrorCode = (typeof SCHUSS_ERROR)[keyof typeof SCHUSS_ERROR];

export type SchussTeam = 1 | 2;
export type SchussGameStatus = "pending" | "verified" | "rejected" | "cancelled" | "expired";
export type SchussApproval = "pending" | "approved" | "rejected";

export type SchussKring = {
  id: string;
  slug: string;
  name: string;
  /** `#RRGGBB` */
  color: string;
};

export type SchussKringWithCount = SchussKring & {
  /** Spelers met deze kring. */
  members: number;
};

export type SchussPlayer = {
  userId: string;
  name: string;
  /** Twee letters voor op de kroonkurk. */
  initials: string;
  /** Afgerond. */
  rating: number;
  games: number;
  wins: number;
  kring: SchussKring | null;
};

export type SchussGamePlayer = SchussPlayer & {
  team: SchussTeam;
  approval: SchussApproval;
  /** Enkel bij een bevestigd potje. Afgerond. */
  ratingBefore: number | null;
  ratingAfter: number | null;
  /** `ratingAfter - ratingBefore`, op de onafgeronde waarden en dan afgerond. */
  delta: number | null;
};

export type SchussGame = {
  id: string;
  status: SchussGameStatus;
  winnerTeam: SchussTeam;
  /** ISO */
  playedAt: string;
  createdAt: string;
  expiresAt: string;
  resolvedAt: string | null;
  createdBy: { userId: string; name: string };
  /** Altijd vier, team 1 eerst. */
  players: SchussGamePlayer[];
  approvals: number;
  rejections: number;
  /** Vanuit wie kijkt. */
  viewer: {
    team: SchussTeam | null;
    approval: SchussApproval | null;
    /** Een speler die nog niet stemde (of van stem wil veranderen) en niet de indiener is. */
    canVote: boolean;
    /** De indiener, zolang het potje open staat. */
    canCancel: boolean;
    won: boolean | null;
    delta: number | null;
  };
};

export type SchussViewerProfile = {
  rating: number;
  peakRating: number;
  games: number;
  wins: number;
  /** Plaats in de globale ranglijst; `null` zolang je geen bevestigd potje hebt. */
  rank: number | null;
  kring: SchussKring | null;
};

export type SchussMe = {
  userId: string;
  name: string;
  initials: string;
  /** `null`: nog niet meegedaan, de app vraagt eerst een kring. */
  profile: SchussViewerProfile | null;
};

/** `GET /schuss`: het beginscherm in één ronde. */
export type SchussHome = {
  me: SchussMe;
  /** Potjes waar jij nog "klopt" of "klopt niet" op moet zeggen. */
  toApprove: SchussGame[];
  /** Potjes waar je al ja op zei, maar die op de anderen wachten. */
  waiting: SchussGame[];
  /** Je laatste afgehandelde potjes. */
  recent: SchussGame[];
  /** Het laatste bevestigde potje met jou erin: voor "nog eens" met dezelfde vier. */
  rematch: { team1: SchussPlayer[]; team2: SchussPlayer[] } | null;
};

export type SchussLeaderboardEntry = {
  rank: number;
  player: SchussPlayer;
};

export type SchussLeaderboard = {
  /** `null`: de globale lijst. */
  kring: SchussKring | null;
  entries: SchussLeaderboardEntry[];
  /** Jouw plaats in deze lijst, ook als je buiten de top valt. */
  me: SchussLeaderboardEntry | null;
  /** Spelers met minstens één bevestigd potje in deze lijst. */
  total: number;
};

export type SchussKringStanding = {
  rank: number;
  kring: SchussKring;
  members: number;
  /** Spelers met minstens één bevestigd potje. */
  activePlayers: number;
  /** Gemiddelde Elo van de beste `SCHUSS_KRING_TOP` actieve spelers. Afgerond. */
  rating: number;
  best: SchussPlayer | null;
};

/** Zoveel spelers tellen mee voor de score van een kring. */
export const SCHUSS_KRING_TOP = 5;

export type SchussPlayerProfile = {
  player: SchussPlayer;
  peakRating: number;
  rank: number | null;
  /** Elo na elk bevestigd potje, oudste eerst; het eerste punt is de start. */
  history: { at: string; rating: number }[];
  recent: SchussGame[];
};

export type SchussPlayerSearch = {
  players: SchussPlayer[];
};

export type SchussGameList = {
  games: SchussGame[];
  /** Geef mee als `cursor` voor de volgende bladzijde; `null` op de laatste. */
  nextCursor: string | null;
};

export type SchussCreateGameInput = {
  team1: [string, string];
  team2: [string, string];
  winnerTeam: SchussTeam;
  /** ISO; standaard nu. Hoogstens `SCHUSS_GAME_DAYS` geleden. */
  playedAt?: string;
};

export type SchussCreateGameResult = {
  game: SchussGame;
  /** `true`: iemand had dit potje al ingegeven, en jouw ingave telt als bevestiging. */
  merged: boolean;
};

// -----------------------------------------------------------------------------
// Inloggen
// -----------------------------------------------------------------------------

/** Minimale lengte van een wachtwoord. */
export const SCHUSS_PASSWORD_MIN = 8;

/** `GET /auth/config`: welke manieren van inloggen deze server aanbiedt. */
export type SchussAuthConfig = {
  password: true;
  vtk: boolean;
};

export type SchussRegisterInput = { name: string; email: string; password: string };
export type SchussLoginInput = { email: string; password: string };

/** Na registreren of inloggen: het token voor `Authorization: Bearer`. */
export type SchussSession = { token: string; userId: string };

/** Het antwoord bij een fout. */
export type SchussErrorBody = { error: string; message?: string };
