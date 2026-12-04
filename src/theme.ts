/**
 * De huisstijl van Schuss.
 *
 * Het spel zelf levert de kleuren: het groen van een bierfles, het goud van een
 * pint, het rood van een kroonkurk, en een koel schuimwit als ondergrond. Barlow
 * Condensed geeft de cijfers het gevoel van een scorebord; Barlow (dezelfde
 * familie, gewone breedte) draagt de lopende tekst.
 */

export const C = {
  /** Flessenglas: de mat, de kop, alles wat "spel" is. */
  glass: '#0F3D2E',
  glassDeep: '#0A2B20',
  glassLine: '#2C5E4C',
  /** Pils: winst, de hoofdknop, wat je aandacht vraagt. */
  lager: '#F2B705',
  lagerSoft: '#FCEBB0',
  /** Kroonkurk: verlies, "klopt niet". */
  cap: '#C8102E',
  capSoft: '#F7D4D9',
  /** Schuim: de achtergrond. */
  foam: '#F3F6EE',
  paper: '#FFFFFF',
  ink: '#14211B',
  inkSoft: '#4E5F57',
  inkFaint: '#8A9A92',
  line: '#DCE5DD',
  win: '#1E8A4C',
} as const;

export const F = {
  display: 'BarlowCondensed_800ExtraBold',
  displayBold: 'BarlowCondensed_700Bold',
  displayMedium: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodyBold: 'Barlow_600SemiBold',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Leesbare tekstkleur op een kringkleur. */
export function onColor(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? C.ink : '#FFFFFF';
}

/** Een kringkleur een tikje donkerder, voor de rand van een kroonkurk. */
export function shade(hex: string, amount = 0.22): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (v: number) => Math.max(0, Math.round(v * (1 - amount)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Kroonkurken zonder kring krijgen dit. */
export const NO_KRING_COLOR = '#9AA8A0';
