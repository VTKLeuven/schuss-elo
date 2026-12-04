import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { C, F } from '../theme';

/**
 * Het verloop van iemands Elo, potje na potje. Op een groene plaat, zoals de
 * mat: de lijn in het goud, het hoogste punt aangeduid, en de startwaarde als
 * stippellijn zodat je ziet of iemand boven of onder het begin staat.
 */
export function RatingChart({ points, start = 1000 }: { points: { rating: number }[]; start?: number }) {
  const [width, setWidth] = useState(0);
  const height = 150;
  const padY = 16;

  if (points.length < 2) {
    return (
      <View style={[styles.plate, styles.empty]}>
        <Text style={styles.emptyText}>Na je eerste bevestigde potje verschijnt hier je verloop.</Text>
      </View>
    );
  }

  const values = points.map((p) => p.rating);
  const min = Math.min(...values, start) - 10;
  const max = Math.max(...values, start) + 10;
  const padX = 10;
  const x = (i: number) => padX + ((width - padX * 2) * i) / (points.length - 1);
  const y = (v: number) => padY + (height - padY * 2) * (1 - (v - min) / (max - min));
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  const peak = values.indexOf(Math.max(...values));
  const last = values.length - 1;

  return (
    <View style={styles.plate} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={C.lager} stopOpacity={0.35} />
              <Stop offset="1" stopColor={C.lager} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Line x1={0} x2={width} y1={y(start)} y2={y(start)} stroke={C.glassLine} strokeDasharray="4 5" strokeWidth={1} />
          <Path d={area} fill="url(#fill)" />
          <Path d={line} stroke={C.lager} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(peak)} cy={y(values[peak])} r={4} fill={C.glass} stroke={C.lager} strokeWidth={2} />
          <Circle cx={x(last)} cy={y(values[last])} r={5} fill={C.lager} />
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={styles.legend}>
        <Text style={styles.legendText}>
          Start {start}, hoogste {values[peak]}
        </Text>
        <Text style={styles.legendText}>{points.length - 1} potjes</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { backgroundColor: C.glass, borderRadius: 18, overflow: 'hidden', paddingTop: 6 },
  empty: { padding: 24 },
  emptyText: { color: 'rgba(255,255,255,0.75)', fontFamily: F.body, fontSize: 15, lineHeight: 21 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 10 },
  legendText: { color: 'rgba(255,255,255,0.7)', fontFamily: F.bodyMedium, fontSize: 12 },
});
