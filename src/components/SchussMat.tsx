import { memo, useState } from 'react';
import { Image, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { SchussMat as MatStyle, SchussMatLogo } from '../api/contract';
import { F } from '../theme';
import { KringShield } from './KringShield';
import { MAT_ASPECT, matShape, type Point } from './matShape';

/**
 * Een schussmat, zoals die op de toog ligt: een lange, smalle strook met een
 * rand, met aan elk uiteinde een rood stuk tegen de rand en daarachter een
 * vlieger met de punt naar de rand, in drie losse vakken: het driehoekje (3),
 * de band (2) en de vijfhoek (1). Hoe dichter bij de rand, hoe meer het waard
 * is. In het midden staat het woordmerk, of op een kringmat het schild van de
 * kring. Een mat met een eigen ontwerp heeft zijn logo op de vliegers. De vorm
 * zelf staat in `matShape.ts`.
 *
 * De mat houdt de verhoudingen van de echte mat (`MAT_ASPECT`) en staat zo
 * groot als past in het midden van zijn vlak.
 *
 * `vertical` ligt rechtop (het scherm "Potje ingeven", met de uiteinden boven
 * en onder); `horizontal` ligt plat.
 */

export { MAT_ASPECT };

const STOP_COLOR = '#E5251E';

const LOGOS: Record<SchussMatLogo, { source: number; aspect: number }> = {
  elixir: { source: require('../../assets/mats/elixir.png'), aspect: 852 / 504 },
};

type Props = {
  mat: Pick<MatStyle, 'board' | 'kite' | 'ink' | 'kring' | 'stop' | 'logo'>;
  orientation?: 'vertical' | 'horizontal';
  /** De cijfers 1, 2, 3 in de vakken. */
  numbers?: boolean;
  /** Woordmerk of kringschild in het midden. */
  logo?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const SchussMat = memo(function SchussMat({
  mat,
  orientation = 'vertical',
  numbers = true,
  logo = true,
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
    // (langs, dwars) naar (x, y) op het scherm.
    const xy = ([along, across]: Point): Point => (vertical ? [across, along] : [along, across]);
    const shape = matShape(vertical ? size.h : size.w, vertical ? size.w : size.h, xy);
    const numberSize = Math.max(8, shape.kiteWidth * 0.13);
    const shieldSize = Math.min(shape.matWidth * 0.34, shape.middle * 0.9);
    const art = mat.logo ? LOGOS[mat.logo] : null;
    // Rechtop staat de bovenste vlieger op zijn kop, zoals voor de speler aan de overkant.
    const turn = (end: boolean) => (vertical ? (end ? '0deg' : '180deg') : end ? '-90deg' : '90deg');

    return (
      <>
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Path d={shape.edge} fill={mat.kite} />
          <Path d={shape.board} fill={mat.board} />
          {shape.ends.map((end, i) => (
            <Path key={`kite${i}`} d={end.pieces} fill={mat.kite} />
          ))}
          {shape.ends.map((end, i) => (
            <Path key={`stop${i}`} d={end.stop} fill={mat.stop ?? STOP_COLOR} />
          ))}
        </Svg>
        {art
          ? shape.logos.map(({ end, at: [x, y], width }) => {
              const height = width / art.aspect;
              return (
                <Image
                  key={`logo${end}`}
                  source={art.source}
                  resizeMode="contain"
                  style={{
                    position: 'absolute',
                    left: x - width / 2,
                    top: y - height / 2,
                    width,
                    height,
                    tintColor: mat.ink,
                    transform: [{ rotate: turn(end) }],
                  }}
                />
              );
            })
          : null}
        {numbers && !art
          ? shape.labels.map(({ end, n, at: [x, y] }) => {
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
                      transform: [{ rotate: turn(end) }],
                    },
                  ]}
                >
                  {n}
                </Text>
              );
            })
          : null}
        {logo && !art ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            {mat.kring && shieldSize > 24 ? (
              <KringShield kring={mat.kring} size={shieldSize / 1.36} plate />
            ) : (
              // Dwars over de mat, in het vrije stuk tussen de twee vliegers.
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                style={[
                  styles.wordmark,
                  {
                    color: mat.kite,
                    fontSize: Math.max(9, Math.min(shape.matWidth * 0.085, shape.middle * 0.5)),
                    transform: [{ rotate: vertical ? '0deg' : '-90deg' }],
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
export const DEFAULT_MAT: Props['mat'] = {
  board: '#16181A',
  kite: '#F2C230',
  ink: '#16181A',
  kring: null,
  stop: STOP_COLOR,
  logo: null,
};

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
  number: {
    position: 'absolute',
    textAlign: 'center',
    fontFamily: F.display,
    opacity: 0.85,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontFamily: F.display, letterSpacing: 4, opacity: 0.55 },
  // Een hele mat, schuin, die rechtsboven uit beeld loopt: herkenbaar, maar stil.
  backdrop: {
    position: 'absolute',
    right: -90,
    top: 14,
    width: 280,
    height: 280 / MAT_ASPECT,
    transform: [{ rotate: '-14deg' }],
  },
});
