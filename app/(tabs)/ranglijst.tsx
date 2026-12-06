import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SchussKringStanding, SchussLeaderboardEntry, SchussKring } from '../../src/api/contract';
import { schuss } from '../../src/api/schuss';
import { Cap } from '../../src/components/Cap';
import { KringShield } from '../../src/components/KringShield';
import { ErrorNote, Loading, Small, Title } from '../../src/components/ui';
import { winRate } from '../../src/format';
import { useSession } from '../../src/state/session';
import { useResource } from '../../src/state/useResource';
import { C, F, S } from '../../src/theme';

type View_ = 'spelers' | 'kringen';

export default function LeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const { home } = useSession();
  const [view, setView] = useState<View_>('spelers');
  const [kring, setKring] = useState<string | undefined>(undefined);

  const kringen = useResource(() => schuss.kringen(), []);
  const players = useResource(() => schuss.leaderboard(kring), [kring]);
  const standings = useResource(() => schuss.kringStand(), []);

  const myKring = home?.me.profile?.kring ?? null;
  const chips = [
    { slug: undefined as string | undefined, name: 'Iedereen', kring: null as SchussKring | null },
    ...(myKring ? [{ slug: myKring.slug, name: myKring.name, kring: myKring }] : []),
    ...(kringen.data?.kringen ?? [])
      .filter((k) => k.members > 0 && k.slug !== myKring?.slug)
      .map((k) => ({ slug: k.slug, name: k.name, kring: k })),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.foam }}>
      <View style={[styles.head, { paddingTop: insets.top + S.md }]}>
        <Title>Ranglijst</Title>
        <View style={styles.segment}>
          {(['spelers', 'kringen'] as View_[]).map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.segmentItem, view === v && styles.segmentActive]}>
              <Text style={[styles.segmentText, view === v && styles.segmentTextActive]}>
                {v === 'spelers' ? 'Spelers' : 'Kringen'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {view === 'spelers' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
            {chips.map((c) => {
              const active = c.slug === kring;
              return (
                <Pressable
                  key={c.slug ?? 'all'}
                  onPress={() => setKring(c.slug)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  {c.kring ? <KringShield kring={c.kring} size={20} /> : null}
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {players.error && !players.data ? (
            <View style={{ padding: S.lg }}>
              <ErrorNote message={players.error} onRetry={players.reload} />
            </View>
          ) : !players.data ? (
            <Loading />
          ) : (
            <FlatList
              data={players.data.entries}
              keyExtractor={(e) => e.player.userId}
              contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: 120, gap: 6 }}
              refreshControl={<RefreshControl refreshing={players.refreshing} onRefresh={players.reload} />}
              renderItem={({ item }) => <PlayerRow entry={item} me={item.player.userId === home?.me.userId} />}
              ListEmptyComponent={
                <Small style={{ padding: S.lg }}>Nog niemand met een bevestigd potje in deze lijst.</Small>
              }
              ListFooterComponent={
                players.data.total > players.data.entries.length ? (
                  <Small style={{ textAlign: 'center', marginTop: S.md }}>
                    Top {players.data.entries.length} van {players.data.total} spelers
                  </Small>
                ) : undefined
              }
            />
          )}
          {players.data?.me && !players.data.entries.some((e) => e.player.userId === home?.me.userId) ? (
            <View style={styles.pinned}>
              <PlayerRow entry={players.data.me} me />
            </View>
          ) : null}
        </>
      ) : standings.error && !standings.data ? (
        <View style={{ padding: S.lg }}>
          <ErrorNote message={standings.error} onRetry={standings.reload} />
        </View>
      ) : !standings.data ? (
        <Loading />
      ) : (
        <FlatList
          data={standings.data.standings}
          keyExtractor={(s) => s.kring.id}
          contentContainerStyle={{ padding: S.lg, paddingBottom: 120, gap: 8 }}
          refreshControl={<RefreshControl refreshing={standings.refreshing} onRefresh={standings.reload} />}
          ListHeaderComponent={
            <Small style={{ marginBottom: S.sm }}>
              Een kring staat zo hoog als het gemiddelde van haar vijf beste spelers.
            </Small>
          }
          renderItem={({ item }) => (
            <KringRow
              standing={item}
              mine={item.kring.slug === myKring?.slug}
              onPress={() => {
                setKring(item.kring.slug);
                setView('spelers');
              }}
            />
          )}
        />
      )}
    </View>
  );
}

function PlayerRow({ entry, me }: { entry: SchussLeaderboardEntry; me: boolean }) {
  const router = useRouter();
  const { rank, player } = entry;
  const podium = rank <= 3;
  return (
    <Pressable
      onPress={() => router.push(`/speler/${player.userId}`)}
      style={({ pressed }) => [styles.row, me && styles.rowMe, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.rank, podium && styles.rankPodium]}>{rank}</Text>
      <Cap size={podium ? 48 : 40} color={player.kring?.color} color2={player.kring?.color2} initials={player.initials} ring={rank === 1 ? 'lager' : null} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, podium && { fontSize: 17 }]} numberOfLines={1}>
          {player.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {player.kring?.name ?? 'Geen kring'}, {player.games} {player.games === 1 ? 'potje' : 'potjes'}, {winRate(player.wins, player.games)} gewonnen
        </Text>
      </View>
      <Text style={[styles.rating, podium && styles.ratingPodium]}>{player.rating}</Text>
    </Pressable>
  );
}

function KringRow({ standing, mine, onPress }: { standing: SchussKringStanding; mine: boolean; onPress: () => void }) {
  const active = standing.activePlayers > 0;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.kringRow, mine && styles.rowMe, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.rank, standing.rank <= 3 && active && styles.rankPodium]}>{active ? standing.rank : '–'}</Text>
      <KringShield kring={standing.kring} size={40} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{standing.kring.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {active
            ? `${standing.activePlayers} actief${standing.best ? `, beste: ${standing.best.name}` : ''}`
            : standing.members > 0
              ? `${standing.members} ${standing.members === 1 ? 'lid' : 'leden'}, nog geen potjes`
              : 'Nog niemand'}
        </Text>
      </View>
      {active ? <Text style={styles.rating}>{standing.rating}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: {
    paddingHorizontal: S.lg,
    paddingBottom: S.md,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  segment: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 12, padding: 3, marginBottom: 4 },
  segmentItem: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  segmentActive: { backgroundColor: C.glass },
  segmentText: { fontFamily: F.displayBold, fontSize: 15, color: C.inkSoft },
  segmentTextActive: { color: '#fff' },
  // Niet laten krimpen: de lijst eronder (flex: 1) drukt de rij anders plat op iOS.
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chips: { paddingHorizontal: S.lg, gap: 8, paddingBottom: S.md, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.paper,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipActive: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontFamily: F.displayBold, fontSize: 15, color: C.ink },
  chipTextActive: { color: '#fff' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.paper,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: S.md,
    borderWidth: 1,
    borderColor: C.line,
  },
  rowMe: { borderColor: C.lager, borderWidth: 2, backgroundColor: '#FFFBEA' },
  rank: { width: 30, fontFamily: F.display, fontSize: 22, color: C.inkFaint, textAlign: 'center' },
  rankPodium: { color: C.glass, fontSize: 28 },
  name: { fontFamily: F.bodyBold, fontSize: 16, color: C.ink },
  meta: { fontFamily: F.body, fontSize: 12.5, color: C.inkSoft, marginTop: 1 },
  rating: { fontFamily: F.display, fontSize: 24, color: C.glass },
  ratingPodium: { fontSize: 28 },
  pinned: {
    position: 'absolute',
    left: S.lg,
    right: S.lg,
    bottom: S.md,
  },
  kringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.paper,
    borderRadius: 16,
    padding: S.md,
    borderWidth: 1,
    borderColor: C.line,
  },
  kringBadge: { width: 14, height: 40, borderRadius: 4 },
});
