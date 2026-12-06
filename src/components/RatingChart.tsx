import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { C, F } from '../theme';

/**
 * Het verloop van iemands Elo, potje na potje. Op een groene plaat, zoals de
 * mat: de lijn in het goud, het hoogste punt aangeduid, en links een schaal met
 * ronde getallen. De startwaarde staat als stippellijn, zodat je ziet of iemand
 * boven of onder het begin staat.
 *
 * De lijn is een monotone kromme (Fritsch-Carlson): vloeiend, maar ze schiet
 * nooit boven of onder een echt punt uit, zodat een piek in de grafiek ook een
 * echte piek is.
 */

/** Een rond stapje voor de schaal: 5, 10, 20, 25, 50, 100, ... zodat er een stuk of vier lijnen zijn. */
function niceStep(range: number): number {
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * power >= rough) return m * power;
  return 10 * power;
}

/** Monotone kubische interpolatie door de punten, als SVG-pad. */
function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n < 3) return xs.map((x, i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
  const dx = xs.slice(1).map((x, i) => x - xs[i]);
  const slope = ys.slice(1).map((y, i) => (y - ys[i]) / dx[i]);
  const tangent = xs.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    if (slope[i - 1] * slope[i] <= 0) return 0;
    const w1 = 2 * dx[i] + dx[i - 1];
    const w2 = dx[i] + 2 * dx[i - 1];
    return (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
  });
  let d = `M ${xs[0].toFixed(1)} ${ys[0].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C ${(xs[i] + h).toFixed(1)} ${(ys[i] + tangent[i] * h).toFixed(1)}, ${(xs[i + 1] - h).toFixed(1)} ${(
      ys[i + 1] - tangent[i + 1] * h
    ).toFixed(1)}, ${xs[i + 1].toFixed(1)} ${ys[i + 1].toFixed(1)}`;
  }
  return d;
}

const AXIS = 40;

export function RatingChart({ points, start = 1000 }: { points: { rating: number }[]; start?: number }) {
  const [width, setWidth] = useState(0);
  const height = 170;
  const padY = 14;

  if (points.length < 2) {
    return (
      <View style={[styles.plate, styles.empty]}>
        <Text style={styles.emptyText}>Na je eerste bevestigde potje verschijnt hier je verloop.</Text>
      </View>
    );
  }

  const values = points.map((p) => p.rating);
  const step = niceStep(Math.max(20, Math.max(...values, start) - Math.min(...values, start)));
  const min = Math.floor((Math.min(...values, start) - step * 0.25) / step) * step;
  const max = Math.ceil((Math.max(...values, start) + step * 0.25) / step) * step;
  const ticks: number[] = [];
  for (let v = min; v <= max + 0.001; v += step) ticks.push(v);

  const left = AXIS;
  const right = 14;
  const x = (i: number) => left + ((width - left - right) * i) / (points.length - 1);
  const y = (v: number) => padY + (height - padY * 2) * (1 - (v - min) / (max - min));
  const xs = values.map((_, i) => x(i));
  const ys = values.map((v) => y(v));
  const line = smoothPath(xs, ys);
  const bottom = height - padY;
  const area = `${line} L ${xs[xs.length - 1].toFixed(1)} ${bottom} L ${xs[0].toFixed(1)} ${bottom} Z`;
  const peak = values.lastIndexOf(Math.max(...values));
  const last = values.length - 1;

  return (
    <View style={styles.plate} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={{ height }}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.lager} stopOpacity={0.32} />
                <Stop offset="1" stopColor={C.lager} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {ticks.map((t) => (
              <Line key={t} x1={left} x2={width - right} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
            ))}
            <Line
              x1={left}
              x2={width - right}
              y1={y(start)}
              y2={y(start)}
              stroke="rgba(255,255,255,0.35)"
              strokeDasharray="4 5"
              strokeWidth={1}
            />
            <Path d={area} fill="url(#fill)" />
            <Path d={line} stroke={C.lager} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={xs[peak]} cy={ys[peak]} r={4} fill={C.glass} stroke={C.lager} strokeWidth={2} />
            <Circle cx={xs[last]} cy={ys[last]} r={5} fill={C.lager} />
          </Svg>
          {ticks.map((t) => (
            <Text key={t} allowFontScaling={false} style={[styles.tick, { top: y(t) - 8 }]}>
              {t}
            </Text>
          ))}
        </View>
      ) : (
        <View style={{ height }} />
      )}
      <View style={styles.legend}>
        <Text style={styles.legendText}>
          Start {start}, hoogste {values[peak]}
        </Text>
        <Text style={styles.legendText}>
          {points.length - 1} {points.length - 1 === 1 ? 'potje' : 'potjes'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { backgroundColor: C.glass, borderRadius: 18, overflow: 'hidden', paddingTop: 8 },
  empty: { padding: 24 },
  emptyText: { color: 'rgba(255,255,255,0.75)', fontFamily: F.body, fontSize: 15, lineHeight: 21 },
  tick: {
    position: 'absolute',
    left: 0,
    width: AXIS - 8,
    textAlign: 'right',
    fontFamily: F.bodyMedium,
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.55)',
  },
  legend: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 10, paddingTop: 2 },
  legendText: { color: 'rgba(255,255,255,0.7)', fontFamily: F.bodyMedium, fontSize: 12 },
});
