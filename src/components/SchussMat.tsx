import { memo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import type { SchussMat as MatStyle } from '../api/contract';
import { F } from '../theme';
import { KringShield } from './KringShield';

/**
 * Een schussmat, zoals die op de toog ligt: een lange plank met aan elk uiteinde
 * een vlieger, met de punt naar de rand. Twee lijnen delen de vlieger in drie
 * vakken: het puntje (3), de band erachter (2) en het brede stuk naar het
 * midden (1). Hoe dichter bij de rand, hoe meer het waard is. In het midden
 * staat het woordmerk, of op een kringmat het schild van de kring.
 *
 * De kleuren komen uit de mat die de speler koos in de shop.
 *
 * `vertical` ligt rechtop (het scherm "Potje ingeven", met de uiteinden boven
 * en onder); `horizontal` ligt plat, als decor achter een kop.
 */

/** Waar op de vlieger (0 = punt, 1 = het midden van de mat) de lijnen en de breedste plek liggen. */
const LINE_32 = 0.24;
const LINE_21 = 0.47;
const WIDEST = 0.72;

/** Halve breedte van de vlieger op `t`, als fractie van de halve breedte. */
function spread(t: number): number {
  return t <= WIDEST ? t / WIDEST : (1 - t) / (1 - WIDEST);
}

type Geometry = {
  /** Lengte van de mat (langs de lange as) en breedte. */
  length: number;
  width: number;
  margin: number;
  kiteLength: number;
  kiteWidth: number;
};

function geometry(length: number, width: number): Geometry {
  const kiteWidth = width * 0.8;
  const margin = Math.min(length * 0.035, width * 0.09);
  const kiteLength = Math.min(length * 0.43 - margin, kiteWidth * 1.45);
  return { length, width, margin, kiteLength, kiteWidth };
}

/** Een punt op de vlieger aan het begin (`end = false`) of het einde van de mat, in (langs, dwars). */
function onKite(g: Geometry, end: boolean, t: number, side: number): [number, number] {
  const along = g.margin + t * g.kiteLength;
  const across = g.width / 2 + side * spread(t) * (g.kiteWidth / 2);
  return [end ? g.length - along : along, across];
}

type Props = {
  mat: Pick<MatStyle, 'board' | 'kite' | 'ink' | 'kring'>;
  orientation?: 'vertical' | 'horizontal';
  /** De cijfers 1, 2, 3 in de vakken. */
  numbers?: boolean;
  /** Woordmerk of kringschild in het midden. */
  logo?: boolean;
  /** Afgeronde hoeken van de plank. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

export const SchussMat = memo(function SchussMat({
  mat,
  orientation = 'vertical',
  numbers = true,
  logo = true,
  radius = 18,
  style,
}: Props) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || Math.abs(size.w - width) > 0.5 || Math.abs(size.h - height) > 0.5) setSize({ w: width, h: height });
  };

  const vertical = orientation === 'vertical';
  const content = (() => {
    if (!size || size.w < 24 || size.h < 24) return null;
    const g = geometry(vertical ? size.h : size.w, vertical ? size.w : size.h);
    // (langs, dwars) naar (x, y) op het scherm.
    const xy = ([along, across]: [number, number]): [number, number] => (vertical ? [across, along] : [along, across]);
    const pt = (p: [number, number]) => xy(p).map((v) => v.toFixed(1)).join(' ');

    const kite = (end: boolean) =>
      [
        `M ${pt(onKite(g, end, 0, 0))}`,
        `L ${pt(onKite(g, end, WIDEST, -1))}`,
        `L ${pt(onKite(g, end, 1, 0))}`,
        `L ${pt(onKite(g, end, WIDEST, 1))}`,
        'Z',
      ].join(' ');

    const cut = (end: boolean, t: number, key: string) => {
      const [x1, y1] = xy(onKite(g, end, t, -1));
      const [x2, y2] = xy(onKite(g, end, t, 1));
      return (
        <Line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={mat.ink} strokeWidth={Math.max(2, g.width * 0.012)} />
      );
    };

    // Het zwaartepunt van elk vak, voor het cijfer.
    const labels: { n: number; t: number }[] = [
      { n: 3, t: LINE_32 * 0.64 },
      { n: 2, t: (LINE_32 + LINE_21) / 2 },
      { n: 1, t: 0.7 },
    ];
    const numberSize = Math.max(14, Math.min(g.kiteWidth * 0.16, g.kiteLength * 0.12));
    const shieldSize = Math.min(g.width * 0.34, Math.max(0, g.length - 2 * (g.margin + g.kiteLength)) * 0.8);

    return (
      <>
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Rect x={0} y={0} width={size.w} height={size.h} rx={radius} fill={mat.board} />
          <Rect
            x={3}
            y={3}
            width={size.w - 6}
            height={size.h - 6}
            rx={Math.max(0, radius - 3)}
            fill="none"
            stroke={mat.kite}
            strokeOpacity={0.35}
            strokeWidth={1.5}
          />
          {[false, true].map((end) => (
            <Path key={String(end)} d={kite(end)} fill={mat.kite} />
          ))}
          {[false, true].flatMap((end) => [cut(end, LINE_32, `${end}a`), cut(end, LINE_21, `${end}b`)])}
        </Svg>
        {numbers
          ? [false, true].flatMap((end) =>
              labels.map(({ n, t }) => {
                const [x, y] = xy(onKite(g, end, t, 0));
                const box = numberSize * 1.6;
                return (
                  <Text
                    key={`${end}${n}`}
                    allowFontScaling={false}
                    style={[
                      styles.number,
                      {
                        left: x - box / 2,
                        top: y - box / 2,
                        width: box,
                        height: box,
                        lineHeight: box,
                        fontSize: numberSize,
                        color: mat.ink,
                        // Rechtop staat de bovenste vlieger op zijn kop, zoals voor de speler aan de overkant.
                        transform: [{ rotate: vertical ? (end ? '0deg' : '180deg') : end ? '-90deg' : '90deg' }],
                      },
                    ]}
                  >
                    {n}
                  </Text>
                );
              }),
            )
          : null}
        {logo ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            {mat.kring && shieldSize > 24 ? (
              <KringShield kring={mat.kring} size={shieldSize / 1.36} plate />
            ) : (
              <Text
                allowFontScaling={false}
                style={[
                  styles.wordmark,
                  {
                    color: mat.kite,
                    fontSize: Math.max(12, g.width * 0.075),
                    transform: [{ rotate: vertical ? '-90deg' : '0deg' }],
                  },
                ]}
              >
                SCHUSS
              </Text>
            )}
          </View>
        ) : null}
      </>
    );
  })();

  return (
    <View onLayout={onLayout} pointerEvents="none" style={style}>
      {content}
    </View>
  );
});

/** De gratis mat, zolang er nog geen andere gekozen is. */
export const DEFAULT_MAT: Props['mat'] = { board: '#16181A', kite: '#F2C230', ink: '#16181A', kring: null };

/** Een mat als decor: plat, half buiten beeld, achter de kop van een scherm. */
export function MatBackdrop({ mat, opacity = 0.13 }: { mat?: Props['mat']; opacity?: number }) {
  const look = mat ?? DEFAULT_MAT;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <SchussMat
        mat={{ ...look, board: 'rgba(0,0,0,0)' as string }}
        orientation="horizontal"
        numbers
        logo={false}
        style={[styles.backdrop, { opacity }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  number: { position: 'absolute', textAlign: 'center', fontFamily: F.display, opacity: 0.85 },
  center: { alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontFamily: F.display, letterSpacing: 4, opacity: 0.55 },
  // Een hele mat, schuin, die rechtsboven uit beeld loopt: herkenbaar, maar stil.
  backdrop: {
    position: 'absolute',
    right: -120,
    top: 18,
    width: 360,
    height: 92,
    transform: [{ rotate: '-14deg' }],
  },
});
