import { StyleSheet, Text, View } from 'react-native';

import { F } from '../theme';

/**
 * De scorevakken van de mat, als vage lijnen achter de kop van een scherm:
 * drie vakken die naar de rand toe meer waard zijn. Enkel decor;
 * `pointerEvents="none"`.
 */
export function MatLines() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.zone, { right: 18 + i * 46 }]}>
          <Text style={styles.number}>{3 - i}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 46,
    borderLeftWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 18,
  },
  number: { fontFamily: F.display, fontSize: 28, color: 'rgba(255,255,255,0.07)' },
});
