import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SchussPlayerProfile, SchussRival } from '../api/contract';
import { firstName, signed, winRate } from '../format';
import { C, F, S } from '../theme';
import { Cap } from './Cap';
import { GameCard } from './GameCard';
import { KringShield } from './KringShield';
import { MAT_ASPECT, MatBackdrop, SchussMat } from './SchussMat';
import { RatingChart } from './RatingChart';
import { Heading, Small } from './ui';

/** Een speler: de kop op de mat, vier cijfers, het verloop en de laatste potjes. */
export function PlayerView({
  profile,
  refreshing,
  onRefresh,
  top,
  children,
  matAction,
}: {
  profile: SchussPlayerProfile;
  refreshing: boolean;
  onRefresh: () => void;
  /** Iets boven in de kop, zoals een terugknop. */
  top?: ReactNode;
  /** Iets onder de potjes, zoals de instellingen op je eigen profiel. */
  children?: ReactNode;
  /** Onder de mat, zoals de knop naar de shop op je eigen profiel. */
  matAction?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { player, rank, peakRating, history, recent, stats, mat } = profile;
  const own = matAction !== undefined;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.foam }}
      contentContainerStyle={{ paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
    >
      <View style={[styles.hero, { paddingTop: insets.top + S.sm }]}>
        <MatBackdrop />
        {top}
        <View style={styles.who}>
          <Cap size={84} color={player.kring?.color} color2={player.kring?.color2} initials={player.initials} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{player.name}</Text>
            <View style={styles.kringRow}>
              <KringShield kring={player.kring} size={16} plate />
              <Text style={styles.kring}>{player.kring?.name ?? 'Geen kring'}</Text>
            </View>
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

        {player.games > 0 ? (
          <View style={styles.section}>
            <Heading>Statistieken</Heading>
            <View style={styles.grid}>
              <Tile
                value={stats.streak ? `${stats.streak.length}×` : '–'}
                label={stats.streak ? (stats.streak.won ? 'gewonnen op rij' : 'verloren op rij') : 'reeks'}
                tone={stats.streak ? (stats.streak.won ? 'win' : 'loss') : undefined}
              />
              <Tile value={String(stats.longestWinStreak)} label="langste winstreeks" />
              <Tile
                value={stats.week.games ? signed(stats.week.delta) : '–'}
                label={stats.week.games ? `deze week, ${stats.week.wins} van ${stats.week.games} gewonnen` : 'deze week nog niet gespeeld'}
                tone={stats.week.delta > 0 ? 'win' : stats.week.delta < 0 ? 'loss' : undefined}
              />
              <Tile value={stats.bestGame ? signed(stats.bestGame.delta) : '–'} label="beste potje" tone={stats.bestGame ? 'win' : undefined} />
              <Tile value={String(stats.lowestRating)} label="laagste Elo" />
              <Tile value={stats.averageOpponent ? String(stats.averageOpponent) : '–'} label="gem. Elo tegenstanders" />
            </View>
          </View>
        ) : null}

        {stats.partners.length > 0 || stats.nemesis || stats.favouriteVictim ? (
          <View style={styles.section}>
            <Heading>Met en tegen</Heading>
            <View style={styles.card}>
              {stats.bestPartner ? (
                <RivalRow title="Beste duo" rival={stats.bestPartner} note={`${winRate(stats.bestPartner.wins, stats.bestPartner.games)} samen gewonnen`} />
              ) : null}
              {stats.partners.filter((r) => r.player.userId !== stats.bestPartner?.player.userId).map((r) => (
                <RivalRow key={r.player.userId} title="Speelt vaak mee" rival={r} note={`${r.games} potjes samen, ${r.wins} gewonnen`} />
              ))}
              {stats.nemesis ? (
                <RivalRow
                  title="Aartsvijand"
                  rival={stats.nemesis}
                  note={`${stats.nemesis.games - stats.nemesis.wins} keer van ${firstName(stats.nemesis.player.name)} verloren`}
                  tone="loss"
                />
              ) : null}
              {stats.favouriteVictim ? (
                <RivalRow
                  title="Lievelingsslachtoffer"
                  rival={stats.favouriteVictim}
                  note={`${stats.favouriteVictim.wins} keer van ${firstName(stats.favouriteVictim.player.name)} gewonnen`}
                  tone="win"
                />
              ) : null}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Heading>{own ? 'Jouw mat' : 'Mat'}</Heading>
          <SchussMat mat={mat} orientation="horizontal" style={styles.mat} />
          <Small>{mat.name}</Small>
          {matAction}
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

function Tile({ value, label, tone }: { value: string; label: string; tone?: 'win' | 'loss' }) {
  return (
    <View style={styles.tile}>
      <Text
        allowFontScaling={false}
        style={[styles.tileValue, tone === 'win' && { color: C.win }, tone === 'loss' && { color: C.cap }]}
      >
        {value}
      </Text>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function RivalRow({ title, rival, note, tone }: { title: string; rival: SchussRival; note: string; tone?: 'win' | 'loss' }) {
  const router = useRouter();
  const p = rival.player;
  return (
    <Pressable
      onPress={() => router.push(`/speler/${p.userId}`)}
      style={({ pressed }) => [styles.rival, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${p.name}, ${note}`}
    >
      <Cap size={40} color={p.kring?.color} color2={p.kring?.color2} initials={p.initials} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rivalTitle, tone === 'win' && { color: C.win }, tone === 'loss' && { color: C.cap }]}>{title}</Text>
        <Text style={styles.rivalName} numberOfLines={1}>
          {p.name}
        </Text>
        <Text style={styles.rivalNote}>{note}</Text>
      </View>
      <Text style={styles.rivalRating}>{p.rating}</Text>
    </Pressable>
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
  kringRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  kring: { fontFamily: F.bodyMedium, fontSize: 15, color: C.lager },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: S.md, marginTop: S.xl },
  statValue: { fontFamily: F.display, fontSize: 28, color: '#fff' },
  statBig: { fontSize: 44, lineHeight: 46, color: C.lager },
  statLabel: { fontFamily: F.body, fontSize: 12, color: 'rgba(255,255,255,0.65)', lineHeight: 15 },
  body: { paddingHorizontal: S.lg, paddingTop: S.xl, gap: S.xl },
  section: { gap: S.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tile: {
    width: '31.5%',
    flexGrow: 1,
    backgroundColor: C.paper,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    padding: S.md,
    minHeight: 84,
  },
  tileValue: { fontFamily: F.display, fontSize: 26, color: C.ink },
  tileLabel: { fontFamily: F.body, fontSize: 12, lineHeight: 15, color: C.inkSoft, marginTop: 2 },
  card: { backgroundColor: C.paper, borderRadius: 18, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.md },
  rival: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md },
  rivalTitle: { fontFamily: F.displayBold, fontSize: 13, color: C.inkSoft },
  rivalName: { fontFamily: F.bodyBold, fontSize: 16, color: C.ink },
  rivalNote: { fontFamily: F.body, fontSize: 13, color: C.inkSoft },
  rivalRating: { fontFamily: F.display, fontSize: 22, color: C.glass },
  mat: { aspectRatio: MAT_ASPECT },
});
