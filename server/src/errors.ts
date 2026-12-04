import { SCHUSS_ERROR, type SchussErrorCode } from './contract.js';

/**
 * Een verwachte fout: een code die de app kent, een HTTP-status en een zin die
 * de app kan tonen. Alles wat geen `HttpError` is, wordt een 500 zonder details.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: SchussErrorCode,
    message?: string,
  ) {
    super(message ?? MESSAGES[code] ?? code);
    this.name = 'HttpError';
  }
}

const STATUS: Partial<Record<SchussErrorCode, number>> = {
  [SCHUSS_ERROR.unauthenticated]: 401,
  [SCHUSS_ERROR.invalidCredentials]: 401,
  [SCHUSS_ERROR.invalidLoginCode]: 401,
  [SCHUSS_ERROR.notAPlayer]: 403,
  [SCHUSS_ERROR.notCreator]: 403,
  [SCHUSS_ERROR.notFound]: 404,
  [SCHUSS_ERROR.gameNotFound]: 404,
  [SCHUSS_ERROR.playerNotFound]: 404,
  [SCHUSS_ERROR.unknownKring]: 404,
  [SCHUSS_ERROR.emailTaken]: 409,
  [SCHUSS_ERROR.profileRequired]: 409,
  [SCHUSS_ERROR.gameClosed]: 409,
  [SCHUSS_ERROR.tooManyOpen]: 429,
  [SCHUSS_ERROR.tooManyToday]: 429,
  [SCHUSS_ERROR.unknownItem]: 404,
  [SCHUSS_ERROR.notEnoughCoins]: 409,
  [SCHUSS_ERROR.notOwned]: 409,
  [SCHUSS_ERROR.rateLimited]: 429,
  [SCHUSS_ERROR.vtkUnavailable]: 503,
};

const MESSAGES: Partial<Record<SchussErrorCode, string>> = {
  [SCHUSS_ERROR.unauthenticated]: 'Je moet ingelogd zijn.',
  [SCHUSS_ERROR.invalidRequest]: 'De aanvraag klopt niet.',
  [SCHUSS_ERROR.notFound]: 'Niet gevonden.',
  [SCHUSS_ERROR.rateLimited]: 'Te veel pogingen. Probeer het over een kwartier opnieuw.',
  [SCHUSS_ERROR.invalidCredentials]: 'E-mailadres of wachtwoord klopt niet.',
  [SCHUSS_ERROR.emailTaken]: 'Er bestaat al een account met dat e-mailadres. Log in.',
  [SCHUSS_ERROR.weakPassword]: 'Kies een wachtwoord van minstens 8 tekens.',
  [SCHUSS_ERROR.vtkUnavailable]: 'Inloggen met VTK staat niet aan op deze server.',
  [SCHUSS_ERROR.invalidLoginCode]: 'De login is verlopen. Probeer opnieuw.',
  [SCHUSS_ERROR.profileRequired]: 'Kies eerst je kring.',
  [SCHUSS_ERROR.invalidPlayers]: 'Een potje is twee tegen twee: vier verschillende spelers, en jij speelt mee.',
  [SCHUSS_ERROR.invalidDate]: 'Dat potje is te lang geleden of ligt in de toekomst.',
  [SCHUSS_ERROR.notAPlayer]: 'Je speelde niet mee in dit potje.',
  [SCHUSS_ERROR.notCreator]: 'Enkel wie het potje ingaf, kan het intrekken.',
  [SCHUSS_ERROR.gameNotFound]: 'Dat potje bestaat niet.',
  [SCHUSS_ERROR.playerNotFound]: 'Die speler bestaat niet.',
  [SCHUSS_ERROR.gameClosed]: 'Dit potje is al afgehandeld.',
  [SCHUSS_ERROR.tooManyOpen]: 'Je hebt al te veel potjes die op bevestiging wachten.',
  [SCHUSS_ERROR.unknownKring]: 'Die kring bestaat niet.',
  [SCHUSS_ERROR.invalidKringName]: 'Een kringnaam is 2 tot 40 tekens.',
  [SCHUSS_ERROR.tooManyToday]: 'Vandaag al 15 potjes gespeeld. Morgen mag er weer.',
  [SCHUSS_ERROR.unknownItem]: 'Die mat bestaat niet.',
  [SCHUSS_ERROR.notEnoughCoins]: 'Niet genoeg muntjes. Win nog wat potjes.',
  [SCHUSS_ERROR.notOwned]: 'Die mat heb je nog niet gekocht.',
};

/** Een fout met de status die bij haar code hoort. */
export function fail(code: SchussErrorCode, message?: string): HttpError {
  return new HttpError(STATUS[code] ?? 400, code, message);
}
