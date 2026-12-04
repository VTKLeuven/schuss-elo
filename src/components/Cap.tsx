import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { C, F, NO_KRING_COLOR, onColor, shade } from '../theme';

/**
 * Een kroonkurk: zo ziet een speler eruit in deze app.
 *
 * Eenentwintig tanden, zoals een echte. Een kring heeft twee kleuren: de
 * geplooide rand is de tweede, het vlakke midden de eerste, met een dun
 * randje van de tweede eromheen. De initialen staan erop
 * zoals een merknaam op een dop. Getekend als SVG met een gewone `Text`
 * erbovenop, omdat een geladen lettertype in `react-native-svg` niet op elk
 * platform betrouwbaar doorkomt.
 */

const TEETH = 21;

function crimpPath(size: number): string {
  const c = size / 2;
  const outer = size / 2 - 1;
  const inner = outer * 0.88;
  const points: [number, number][] = [];
  for (let k = 0; k < TEETH * 2; k++) {
    const angle = (k * Math.PI) / TEETH - Math.PI / 2;
    const r = k % 2 === 0 ? outer : inner;
    points.push([c + r * Math.cos(angle), c + r * Math.sin(angle)]);
  }
  // Kwadratische bochten door de middens, met de tandpunten als controlepunt:
  // dat geeft afgeronde plooien in plaats van een zaagblad.
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points[points.length - 1], points[0]);
  let d = `M ${start[0].toFixed(2)} ${start[1].toFixed(2)}`;
  for (let k = 0; k < points.length; k++) {
    const p = points[k];
    const m = mid(p, points[(k + 1) % points.length]);
    d += ` Q ${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`;
  }
  return `${d} Z`;
}

const pathCache = new Map<number, string>();
function cachedPath(size: number) {
  let d = pathCache.get(size);
  if (!d) {
    d = crimpPath(size);
    pathCache.set(size, d);
  }
  return d;
}

type Props = {
  size?: number;
  color?: string | null;
  /** De tweede kringkleur, voor de rand. Zonder: de eerste, een tint donkerder. */
  color2?: string | null;
  initials?: string;
  /** Een ring eromheen: goud voor de winnaar of de gekozene, rood voor nee. */
  ring?: 'lager' | 'cap' | 'win' | null;
  /** Leeg vakje: een gestippelde plek waar nog een kroonkurk moet komen. */
  empty?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const Cap = memo(function Cap({ size = 44, color, color2, initials, ring = null, empty = false, style }: Props) {
  const fill = color ?? NO_KRING_COLOR;
  const rim = color2 && color ? color2 : shade(fill, 0.28);
  const ringColor = ring === 'lager' ? C.lager : ring === 'cap' ? C.cap : ring === 'win' ? C.win : null;
  const pad = ringColor ? Math.max(3, size * 0.08) : 0;
  const total = size + pad * 2;

  if (empty) {
    return (
      <View
        style={[
          { width: total, height: total, borderRadius: total / 2, borderWidth: 2, borderStyle: 'dashed' },
          styles.empty,
          style,
        ]}
      >
        <Text style={[styles.plus, { fontSize: size * 0.5 }]}>+</Text>
      </View>
    );
  }

  return (
    <View style={[{ width: total, height: total }, style]}>
      {ringColor ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: total / 2, borderWidth: Math.max(2, size * 0.05), borderColor: ringColor },
          ]}
        />
      ) : null}
      <View style={{ position: 'absolute', left: pad, top: pad, width: size, height: size }}>
        <Svg width={size} height={size + 2}>
          <Path d={cachedPath(size)} fill="rgba(10,30,20,0.22)" transform="translate(0, 1.5)" />
          <Path d={cachedPath(size)} fill={rim} />
          <Path d={cachedPath(size)} fill="none" stroke={shade(rim, 0.25)} strokeWidth={Math.max(0.75, size * 0.015)} />
          <Circle cx={size / 2} cy={size / 2} r={size * 0.385} fill={fill} />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={size * 0.385}
            fill="none"
            stroke={color2 && color ? shade(color2, 0.15) : shade(fill, 0.12)}
            strokeWidth={Math.max(1.2, size * 0.045)}
          />
          <Ellipse
            cx={size * 0.38}
            cy={size * 0.33}
            rx={size * 0.17}
            ry={size * 0.08}
            fill="#FFFFFF"
            opacity={0.28}
            transform={`rotate(-35 ${size * 0.38} ${size * 0.33})`}
          />
        </Svg>
        {initials ? (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Text
              allowFontScaling={false}
              style={{
                fontFamily: F.display,
                fontSize: size * 0.34,
                color: onColor(fill),
                letterSpacing: 0.5,
                marginTop: size * 0.02,
              }}
            >
              {initials}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: {
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { color: 'rgba(255,255,255,0.8)', fontFamily: F.display, marginTop: -2 },
});
