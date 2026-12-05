/**
 * De vorm van een schussmat, los van React Native, zodat hij ook buiten de app
 * te tekenen en na te kijken is.
 *
 * De mat is een lange, smalle strook met afgeschuinde hoeken en een rand in de
 * kleur van de vliegers. Elk uiteinde heeft, van de rand naar het midden:
 * - het rode stuk, tegen de rand: een brede band met een smalle hals naar de
 *   punt, met twee holle kwartcirkels ertussen;
 * - de vlieger, bijna zo breed als de mat, met de punt naar de rand, in drie
 *   losse vakken met een smalle naad ertussen: het driehoekje (3), de band (2)
 *   en de vijfhoek (1), die met een stompe punt naar het midden wijst.
 * Tussen de twee stompe punten blijft een stuk plank vrij.
 *
 * Maten komen van de echte mat. Lengtes staan als fractie van de breedte van
 * de vlieger (W), plekken op de vlieger als fractie van zijn lengte (t: 0 is
 * de punt, 1 de stompe punt naar het midden).
 *
 * Coördinaten zijn (langs, dwars): langs de lange as van de mat, dwars erop.
 */

/** Lengte van de vlieger, in W. */
const KITE_LENGTH = 1.29;
/** Naad tussen 3 en 2, tussen 2 en 1, en de breedste plek. */
const LINE_32 = 0.285;
const LINE_21 = 0.587;
const WIDEST = 0.742;

/** Het rode stuk, in W. */
const STOP_WIDTH = 0.292;
const STOP_NECK = 0.102;
const STOP_BAND = 0.065;
const STOP_NECK_LENGTH = 0.015;
const STOP_LENGTH = STOP_BAND + (STOP_WIDTH - STOP_NECK) / 2 + STOP_NECK_LENGTH;
/** Ruimte tussen het rode stuk en de punt van de vlieger, in W. */
const STOP_GAP = 0.055;
/** Vrije plank tussen de twee stompe punten, in W. */
const MIDDLE = 0.4;

/** Breedte van de mat, in W: de vlieger is 79% zo breed als de mat. */
const MAT_WIDTH = 1 / 0.79;
/** Afstand van de rand tot de stompe punt, in W. */
const END_LENGTH = STOP_LENGTH + STOP_GAP + KITE_LENGTH;
const MAT_LENGTH = 2 * END_LENGTH + MIDDLE;

/** Lengte gedeeld door breedte van de mat. */
export const MAT_ASPECT = MAT_LENGTH / MAT_WIDTH;

/** Waar het cijfer van elk vak staat, als t. */
const LABELS: { n: 1 | 2 | 3; t: number }[] = [
  { n: 3, t: 0.185 },
  { n: 2, t: 0.445 },
  { n: 1, t: 0.74 },
];
/** Waar een logo op de vlieger staat (midden van vak 1), als t, en hoe breed, in W. */
const LOGO_T = 0.7;
const LOGO_WIDTH = 0.66;

export type Point = [number, number];

export type MatShape = {
  /** Breedte van de mat zelf, binnen het vlak. */
  matWidth: number;
  /** Breedte van de vlieger. */
  kiteWidth: number;
  /** Lengte van het vrije stuk plank in het midden. */
  middle: number;
  /** De rand (de hele mat) en de plank erbinnen. */
  edge: string;
  board: string;
  /** Per uiteinde: de drie vakken en het rode stuk. */
  ends: { pieces: string; stop: string }[];
  /** Waar de cijfers staan, per uiteinde (`end`: het uiteinde aan het einde van de lange as). */
  labels: { end: boolean; n: 1 | 2 | 3; at: Point }[];
  /** Waar een logo op de vliegers komt: midden en breedte. */
  logos: { end: boolean; at: Point; width: number }[];
};

/**
 * De mat, zo groot als past in een vlak van `length` (langs) op `width`
 * (dwars), in het midden ervan. `map` zet (langs, dwars) om naar
 * schermcoördinaten; paden en punten komen al omgezet terug.
 */
export function matShape(length: number, width: number, map: (p: Point) => Point = (p) => p): MatShape {
  const matWidth = Math.max(0, Math.min(width, length / MAT_ASPECT));
  const matLength = matWidth * MAT_ASPECT;
  const W = matWidth / MAT_WIDTH;
  const a0 = (length - matLength) / 2;
  const c0 = (width - matWidth) / 2;
  const mid = width / 2;
  const kiteLength = W * KITE_LENGTH;
  const seam = Math.max(1, W * 0.012);
  const big = W * 0.03;
  const small = W * 0.01;

  const fmt = (p: Point) =>
    map(p)
      .map((v) => v.toFixed(1))
      .join(' ');

  // De mat: een rechthoek met afgeschuinde hoeken; de plank ligt een randbreedte naar binnen.
  const chamfer = matWidth * 0.075;
  const rim = Math.max(1, matWidth * 0.022);
  const plate = (inset: number) => {
    const a = a0 + inset;
    const b = a0 + matLength - inset;
    const l = c0 + inset;
    const r = c0 + matWidth - inset;
    // Een schuine kant die evenwijdig naar binnen schuift, begint iets dichter bij de hoek.
    const ch = Math.max(0, chamfer - inset * (2 - Math.SQRT2));
    const pts: Point[] = [
      [a + ch, l],
      [b - ch, l],
      [b, l + ch],
      [b, r - ch],
      [b - ch, r],
      [a + ch, r],
      [a, r - ch],
      [a, l + ch],
    ];
    return rounded(pts, pts.map(() => matWidth * 0.012), fmt);
  };

  const end = (far: boolean) => {
    const along = (d: number) => (far ? a0 + matLength - d : a0 + d);
    const kiteStart = (STOP_LENGTH + STOP_GAP) * W;

    const spread = (t: number) => (t <= WIDEST ? t / WIDEST : (1 - t) / (1 - WIDEST)) * (W / 2);
    const onKite = (t: number, side: number): Point => [along(kiteStart + t * kiteLength), mid + side * spread(t)];
    const gapT = seam / 2 / kiteLength;

    const three = rounded(
      [onKite(0, 0), onKite(LINE_32 - gapT, 1), onKite(LINE_32 - gapT, -1)],
      [big, small, small],
      fmt,
    );
    const two = rounded(
      [onKite(LINE_32 + gapT, -1), onKite(LINE_32 + gapT, 1), onKite(LINE_21 - gapT, 1), onKite(LINE_21 - gapT, -1)],
      [small, small, small, small],
      fmt,
    );
    const one = rounded(
      [onKite(LINE_21 + gapT, -1), onKite(LINE_21 + gapT, 1), onKite(WIDEST, 1), onKite(1, 0), onKite(WIDEST, -1)],
      [small, small, big, big, big],
      fmt,
    );

    // Het rode stuk, tegen de rand: u langs vanaf de rand, v dwars vanaf het midden.
    const hw = (STOP_WIDTH / 2) * W;
    const hn = (STOP_NECK / 2) * W;
    const b = STOP_BAND * W;
    const r = hw - hn;
    const s = STOP_NECK_LENGTH * W;
    const k = 0.5523 * r;
    const at = (u: number, v: number): Point => [along(u), mid + v];
    const stop = [
      `M ${fmt(at(0, -hw))}`,
      `L ${fmt(at(0, hw))}`,
      `L ${fmt(at(b, hw))}`,
      `C ${fmt(at(b, hw - k))} ${fmt(at(b + r - k, hn))} ${fmt(at(b + r, hn))}`,
      `L ${fmt(at(b + r + s, hn))}`,
      `L ${fmt(at(b + r + s, -hn))}`,
      `L ${fmt(at(b + r, -hn))}`,
      `C ${fmt(at(b + r - k, -hn))} ${fmt(at(b, -hw + k))} ${fmt(at(b, -hw))}`,
      'Z',
    ].join(' ');

    return { pieces: [three, two, one].join(' '), stop, onKite };
  };

  const ends = [end(false), end(true)];
  return {
    matWidth,
    kiteWidth: W,
    middle: MIDDLE * W,
    edge: plate(0),
    board: plate(rim),
    ends: ends.map(({ pieces, stop }) => ({ pieces, stop })),
    labels: ends.flatMap((e, i) => LABELS.map(({ n, t }) => ({ end: i === 1, n, at: map(e.onKite(t, 0)) }))),
    logos: ends.map((e, i) => ({ end: i === 1, at: map(e.onKite(LOGO_T, 0)), width: LOGO_WIDTH * W })),
  };
}

/** Een gesloten veelhoek met afgeronde hoeken; `radii` per hoek. */
function rounded(points: Point[], radii: number[], fmt: (p: Point) => string): string {
  const n = points.length;
  const parts: string[] = [];
  points.forEach((p, i) => {
    const prev = points[(i + n - 1) % n];
    const next = points[(i + 1) % n];
    const toPrev = unit(prev, p);
    const toNext = unit(next, p);
    const cos = Math.max(-1, Math.min(1, toPrev[0] * toNext[0] + toPrev[1] * toNext[1]));
    const angle = Math.acos(cos);
    // Hoe ver de ronding van de hoek begint, zodat ze een cirkel met straal r benadert.
    const reach = Math.min(radii[i] / Math.tan(angle / 2), 0.45 * dist(prev, p), 0.45 * dist(next, p));
    const a: Point = [p[0] + toPrev[0] * reach, p[1] + toPrev[1] * reach];
    const c: Point = [p[0] + toNext[0] * reach, p[1] + toNext[1] * reach];
    parts.push(`${i === 0 ? 'M' : 'L'} ${fmt(a)} Q ${fmt(p)} ${fmt(c)}`);
  });
  return `${parts.join(' ')} Z`;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function unit(to: Point, from: Point): Point {
  const d = dist(to, from) || 1;
  return [(to[0] - from[0]) / d, (to[1] - from[1]) / d];
}
