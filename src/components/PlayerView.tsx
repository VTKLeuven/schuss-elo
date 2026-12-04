import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SchussPlayerProfile } from '../api/contract';
import { winRate } from '../format';
import { C, F, S } from '../theme';
import { Cap } from './Cap';
import { GameCard } from './GameCard';
import { MatLines } from './MatLines';
import { RatingChart } from './RatingChart';
import { Heading, Small } from './ui';

/** Een speler: de kop op de mat, vier cijfers, het verloop en de laatste potjes. */
export function PlayerView({
  profile,
  refreshing,
  onRefresh,
  top,
  children,
}: {
  profile: SchussPlayerProfile;
  refreshing: boolean;
  onRefresh: () => void;
  /** Iets boven in de kop, zoals een terugknop. */
  top?: ReactNode;
  /** Iets onder de potjes, zoals de instellingen op je eigen profiel. */
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { player, rank, peakRating, history, recent } = profile;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.foam }}
      contentContainerStyle={{ paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
    >
      <View style={[styles.hero, { paddingTop: insets.top + S.sm }]}>
        <MatLines />
        {top}
        <View style={styles.who}>
          <Cap size={84} color={player.kring?.color} initials={player.initials} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{player.name}</Text>
            <Text style={styles.kring}>{player.kring?.name ?? 'Geen kring'}</Text>
          </View>
        </View>
        <View style={styles.stats}>
          <Stat value={String(player.rating)} label="Elo" big />
          <Stat value={rank ? `${rank}e` : '–'} label="plaats" />
          <Stat value={String(peakRating)} label="hoogste" />
          <Stat value={winRate(player.wins, player.games)} label={`van ${player.games} gewonnen`} />
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.section}>
          <Heading>Verloop</Heading>
          <RatingChart points={history} />
        </View>

        <View style={styles.section}>
          <Heading>Laatste potjes</Heading>
          {recent.length === 0 ? <Small>Nog geen bevestigde potjes.</Small> : null}
          {recent.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </View>

        {children}
      </View>
    </ScrollView>
  );
}

function Stat({ value, label, big = false }: { value: string; label: string; big?: boolean }) {
  return (
    <View style={{ flex: big ? 1.3 : 1 }}>
      <Text style={[styles.statValue, big && styles.statBig]} allowFontScaling={false}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: C.glass,
    paddingHorizontal: S.xl,
    paddingBottom: S.xl,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: S.lg, marginTop: S.lg },
  name: { fontFamily: F.display, fontSize: 32, lineHeight: 34, color: '#fff' },
  kring: { fontFamily: F.bodyMedium, fontSize: 15, color: C.lager, marginTop: 2 },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: S.md, marginTop: S.xl },
  statValue: { fontFamily: F.display, fontSize: 28, color: '#fff' },
  statBig: { fontSize: 44, lineHeight: 46, color: C.lager },
  statLabel: { fontFamily: F.body, fontSize: 12, color: 'rgba(255,255,255,0.65)', lineHeight: 15 },
  body: { paddingHorizontal: S.lg, paddingTop: S.xl, gap: S.xl },
  section: { gap: S.md },
});
