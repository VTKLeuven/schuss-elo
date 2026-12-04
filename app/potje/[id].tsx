import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, ChevronLeft, Clock3, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '../../src/dialog';
import { errorMessage } from '../../src/api/client';
import type { SchussGame, SchussGamePlayer } from '../../src/api/contract';
import { schuss } from '../../src/api/schuss';
import { Cap } from '../../src/components/Cap';
import { Body, Button, ErrorNote, Loading, Small } from '../../src/components/ui';
import { firstName, signed, when } from '../../src/format';
import { useSession } from '../../src/state/session';
import { useResource } from '../../src/state/useResource';
import { C, F, S } from '../../src/theme';

const STATUS: Record<SchussGame['status'], { title: string; text: string }> = {
  pending: { title: 'Wacht op bevestiging', text: 'Bij drie keer "klopt" telt het potje. Twee keer "klopt niet" en het vervalt.' },
  verified: { title: 'Bevestigd', text: 'Dit potje telt voor de ranglijst.' },
  rejected: { title: 'Afgekeurd', text: 'Twee spelers zeiden dat het niet klopte. Het telt niet.' },
  cancelled: { title: 'Ingetrokken', text: 'Wie het ingaf, trok het in. Het telt niet.' },
  expired: { title: 'Verlopen', text: 'Niet op tijd bevestigd. Het telt niet.' },
};

export default function GameScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refresh, showToast } = useSession();
  const game = useResource(() => schuss.game(id), [id]);
  const [busy, setBusy] = useState(false);

  const act = async (run: () => Promise<SchussGame>, done: (g: SchussGame) => string) => {
    setBusy(true);
    try {
      const updated = await run();
      game.setData(updated);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(done(updated));
      void refresh();
    } catch (error) {
      Alert.alert('Niet gelukt', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const g = game.data;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.foam }}
      contentContainerStyle={{ paddingTop: insets.top + S.sm, paddingHorizontal: S.lg, paddingBottom: 48, gap: S.lg }}
      refreshControl={<RefreshControl refreshing={game.refreshing} onRefresh={game.reload} />}
    >
      <Pressable accessibilityLabel="Terug" hitSlop={12} onPress={() => router.back()} style={styles.back}>
        <ChevronLeft color={C.ink} size={24} />
      </Pressable>

      {game.error && !g ? <ErrorNote message={game.error} onRetry={game.reload} /> : null}
      {!g ? (
        game.error ? null : <Loading />
      ) : (
        <>
          <View>
            <Text style={styles.title}>{STATUS[g.status].title}</Text>
            <Body style={{ color: C.inkSoft, marginTop: 4 }}>{STATUS[g.status].text}</Body>
          </View>

          <View style={styles.mat}>
            <Team game={g} team={2} />
            <View style={styles.versus}>
              <Text style={styles.versusText}>tegen</Text>
            </View>
            <Team game={g} team={1} />
          </View>

          <Small>
            Gespeeld {when(g.playedAt)}, ingegeven door {g.createdBy.name}.
            {g.status === 'pending' ? ` Kan bevestigd worden tot ${when(g.expiresAt)}.` : ''}
          </Small>

          {g.viewer.canVote ? (
            <View style={{ gap: S.sm }}>
              <Body style={{ fontFamily: F.bodyBold }}>
                {g.viewer.approval === 'pending'
                  ? 'Klopt dit potje?'
                  : g.viewer.approval === 'approved'
                    ? 'Je zei dat het klopt. Van gedacht veranderd?'
                    : 'Je zei dat het niet klopt. Van gedacht veranderd?'}
              </Body>
              <View style={{ flexDirection: 'row', gap: S.sm }}>
                {g.viewer.approval !== 'rejected' ? (
                  <Button
                    kind="cap"
                    label="Klopt niet"
                    disabled={busy}
                    style={{ flex: 1 }}
                    onPress={() => act(() => schuss.vote(g.id, false), () => 'Je zei dat het niet klopt.')}
                  />
                ) : null}
                {g.viewer.approval !== 'approved' ? (
                  <Button
                    kind="glass"
                    label="Klopt"
                    busy={busy}
                    style={{ flex: 1.4 }}
                    onPress={() =>
                      act(
                        () => schuss.vote(g.id, true),
                        (u) =>
                          u.status === 'verified' && u.viewer.delta !== null
                            ? `Potje telt. ${signed(u.viewer.delta)} voor jou.`
                            : 'Bevestigd.',
                      )
                    }
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {g.viewer.canCancel ? (
            <Button
              kind="ghost"
              label="Potje intrekken"
              busy={busy}
              onPress={() =>
                Alert.alert('Potje intrekken?', 'Het telt dan niet, ook niet als de anderen al bevestigden.', [
                  { text: 'Annuleren', style: 'cancel' },
                  {
                    text: 'Intrekken',
                    style: 'destructive',
                    onPress: () => act(() => schuss.cancel(g.id), () => 'Potje ingetrokken.'),
                  },
                ])
              }
            />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function Team({ game, team }: { game: SchussGame; team: 1 | 2 }) {
  const router = useRouter();
  const won = game.winnerTeam === team;
  const players = game.players.filter((p) => p.team === team);
  return (
    <View style={[styles.team, won && styles.teamWon]}>
      <Text style={[styles.teamLabel, won && { color: C.ink }]}>{won ? 'Won' : 'Verloor'}</Text>
      <View style={styles.teamPlayers}>
        {players.map((p) => (
          <Pressable key={p.userId} style={styles.player} onPress={() => router.push(`/speler/${p.userId}`)}>
            <Cap size={64} color={p.kring?.color} color2={p.kring?.color2} initials={p.initials} ring={won ? 'lager' : null} />
            <Text style={[styles.playerName, won && { color: C.ink }]} numberOfLines={1}>
              {firstName(p.name)}
            </Text>
            <PlayerLine player={p} status={game.status} won={won} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function PlayerLine({ player, status, won }: { player: SchussGamePlayer; status: SchussGame['status']; won: boolean }) {
  const color = won ? 'rgba(20,33,27,0.7)' : 'rgba(255,255,255,0.7)';
  if (status === 'verified' && player.delta !== null) {
    return (
      <Text style={[styles.delta, { color: won ? C.ink : '#FFB3BF' }]}>
        {player.ratingAfter} ({signed(player.delta)})
      </Text>
    );
  }
  const Icon = player.approval === 'approved' ? Check : player.approval === 'rejected' ? X : Clock3;
  const text = player.approval === 'approved' ? 'klopt' : player.approval === 'rejected' ? 'klopt niet' : 'nog niet';
  return (
    <View style={styles.approval}>
      <Icon size={14} color={color} strokeWidth={3} />
      <Text style={[styles.approvalText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.paper,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: F.display, fontSize: 36, color: C.ink, lineHeight: 38 },
  mat: { backgroundColor: C.glass, borderRadius: 22, overflow: 'hidden' },
  team: { padding: S.lg, gap: S.md },
  teamWon: { backgroundColor: C.lager },
  teamLabel: { fontFamily: F.display, fontSize: 22, color: 'rgba(255,255,255,0.85)' },
  teamPlayers: { flexDirection: 'row', justifyContent: 'space-around' },
  player: { alignItems: 'center', gap: 4, width: 130 },
  playerName: { fontFamily: F.displayBold, fontSize: 18, color: '#fff' },
  delta: { fontFamily: F.displayBold, fontSize: 16 },
  approval: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  approvalText: { fontFamily: F.bodyMedium, fontSize: 13 },
  versus: { height: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassDeep },
  versusText: { fontFamily: F.displayMedium, fontSize: 15, color: 'rgba(255,255,255,0.6)' },
});
