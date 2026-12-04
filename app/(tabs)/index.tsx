import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { Hand, RotateCcw } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '../../src/dialog';
import { errorMessage } from '../../src/api/client';
import { schuss } from '../../src/api/schuss';
import { Cap } from '../../src/components/Cap';
import { KringShield } from '../../src/components/KringShield';
import { GameCard } from '../../src/components/GameCard';
import { MatBackdrop } from '../../src/components/SchussMat';
import { Body, Button, Heading, Small } from '../../src/components/ui';
import { firstName, signed } from '../../src/format';
import { useSession } from '../../src/state/session';
import { C, F, S } from '../../src/theme';

/** Zo vaak kijkt het beginscherm of er iets te bevestigen viel, zolang het in beeld is. */
const POLL_MS = 8000;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home, refresh, showToast } = useSession();
  const [refreshing, setRefreshing] = useState(false);
  const [voting, setVoting] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      const timer = setInterval(() => void refresh(), POLL_MS);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  if (!home?.me.profile) return null;
  const { me, toApprove, waiting, recent, rematch } = home;
  const profile = me.profile!;

  const vote = async (id: string, approve: boolean) => {
    setVoting(id);
    try {
      const game = await schuss.vote(id, approve);
      if (game.status === 'verified' && game.viewer.delta !== null) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast(`Potje telt. ${signed(game.viewer.delta)} voor jou.`);
      } else if (game.status === 'rejected') {
        showToast('Potje afgekeurd. Het telt niet.');
      } else {
        showToast(approve ? 'Bevestigd. Nog even wachten op de anderen.' : 'Je zei dat het niet klopt.');
      }
      await refresh();
    } catch (error) {
      Alert.alert('Niet gelukt', errorMessage(error));
    } finally {
      setVoting(null);
    }
  };

  const confirmReject = (id: string) =>
    Alert.alert('Klopt het niet?', 'Zeggen twee spelers dat het niet klopt, dan telt het potje niet.', [
      { text: 'Annuleren', style: 'cancel' },
      { text: 'Klopt niet', style: 'destructive', onPress: () => void vote(id, false) },
    ]);

  const nothing = toApprove.length === 0 && waiting.length === 0 && recent.length === 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.foam }}
      contentContainerStyle={{ paddingBottom: S.xxl }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor="#fff"
          onRefresh={async () => {
            setRefreshing(true);
            await refresh();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={[styles.hero, { paddingTop: insets.top + S.md }]}>
        <MatBackdrop />
        <View style={styles.heroTop}>
          <Text style={styles.wordmark}>Schuss</Text>
          {profile.kring ? (
            <View style={styles.kringChip}>
              <KringShield kring={profile.kring} size={18} />
              <Text style={styles.kringChipText}>{profile.kring.name}</Text>
            </View>
          ) : null}
        </View>

        <Pressable style={styles.me} onPress={() => router.push(`/speler/${me.userId}`)}>
          <Cap size={68} color={profile.kring?.color} color2={profile.kring?.color2} initials={me.initials} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rating} allowFontScaling={false}>
              {profile.rating}
            </Text>
            <Text style={styles.rank}>
              {profile.rank ? `${profile.rank}e plaats, ${profile.wins} van ${profile.games} gewonnen` : 'Speel je eerste potje om in de ranglijst te komen'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.actions}>
          <Button big label="Potje ingeven" onPress={() => router.push('/nieuw')} style={{ flex: 1 }} />
          <Button
            big
            kind="light"
            label="Wie begint?"
            icon={<Hand color="#fff" size={20} />}
            onPress={() => router.push('/wie-begint')}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <View style={styles.body}>
        {toApprove.length > 0 ? (
          <View style={styles.section}>
            <Heading>Klopt dit?</Heading>
            <Small style={{ marginTop: -6 }}>Bij drie keer "klopt" telt het potje voor de ranglijst.</Small>
            {toApprove.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                busy={voting === g.id}
                onVote={(approve) => (approve ? void vote(g.id, true) : confirmReject(g.id))}
              />
            ))}
          </View>
        ) : null}

        {rematch ? (
          <Pressable
            onPress={() => router.push({ pathname: '/nieuw', params: { rematch: '1' } })}
            style={({ pressed }) => [styles.rematch, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.rematchCaps}>
              {[...rematch.team1, ...rematch.team2].map((p, i) => (
                <View key={p.userId} style={{ marginLeft: i === 0 ? 0 : i === 2 ? 10 : -12 }}>
                  <Cap size={38} color={p.kring?.color} color2={p.kring?.color2} initials={p.initials} />
                </View>
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rematchTitle}>Nog eens?</Text>
              <Small numberOfLines={1}>
                {rematch.team1.map((p) => firstName(p.name)).join(' & ')} tegen{' '}
                {rematch.team2.map((p) => firstName(p.name)).join(' & ')}
              </Small>
            </View>
            <RotateCcw color={C.glass} size={22} />
          </Pressable>
        ) : null}

        {waiting.length > 0 ? (
          <View style={styles.section}>
            <Heading>Wacht op de anderen</Heading>
            {waiting.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </View>
        ) : null}

        {recent.length > 0 ? (
          <View style={styles.section}>
            <Heading>Laatste potjes</Heading>
            {recent.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </View>
        ) : null}

        {nothing ? (
          <View style={styles.section}>
            <Heading>Nog geen potjes</Heading>
            <Body style={{ color: C.inkSoft }}>
              Leg de mat klaar, laat de app kiezen wie begint, en geef na afloop het potje in. Drie van de vier
              bevestigen, en het telt.
            </Body>
          </View>
        ) : null}
      </View>
    </ScrollView>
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
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontFamily: F.display, fontSize: 26, color: C.lager, letterSpacing: 0.5 },
  kringChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  kringChipText: { fontFamily: F.displayBold, fontSize: 14, color: C.ink },
  me: { flexDirection: 'row', alignItems: 'center', gap: S.lg, marginTop: S.xl },
  rating: { fontFamily: F.display, fontSize: 76, lineHeight: 78, color: '#fff', letterSpacing: -1 },
  rank: { fontFamily: F.bodyMedium, fontSize: 14, color: 'rgba(255,255,255,0.75)', marginTop: -4 },
  actions: { flexDirection: 'row', gap: S.sm, marginTop: S.xl },
  body: { paddingHorizontal: S.lg, paddingTop: S.xl, gap: S.xl },
  section: { gap: S.md },
  rematch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.lagerSoft,
    borderRadius: 18,
    padding: S.md,
    borderWidth: 1,
    borderColor: '#EED98A',
  },
  rematchCaps: { flexDirection: 'row' },
  rematchTitle: { fontFamily: F.displayBold, fontSize: 20, color: C.ink },
});
