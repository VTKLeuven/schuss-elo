import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '../src/dialog';
import { errorMessage } from '../src/api/client';
import type { SchussPlayer } from '../src/api/contract';
import { schuss } from '../src/api/schuss';
import { Cap } from '../src/components/Cap';
import { DEFAULT_MAT, SchussMat } from '../src/components/SchussMat';
import { Button } from '../src/components/ui';
import { firstName } from '../src/format';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';

/**
 * Een potje ingeven, op de mat zelf.
 *
 * Het scherm ís de mat, rechtop: jouw team aan de onderkant, de tegenstanders
 * bovenaan, en elke speler een kroonkurk in zijn hoek, waar hij in het echt ook
 * start. Je tikt op een lege hoek om er iemand te zetten, en op de helft van de
 * mat van wie won. Dat zijn de enige twee dingen die je moet doen; datum en uur
 * zijn "nu", want je geeft het in aan de tafel.
 *
 * "Nog eens" (`?rematch=1`) zet de vier van het laatste potje al klaar: dan is
 * het enkel nog de winnaar aantikken en ingeven.
 */

type Slots = [SchussPlayer | null, SchussPlayer | null, SchussPlayer | null, SchussPlayer | null];
// 0 en 1: jouw team (team 1, onderaan). 2 en 3: de tegenstanders (team 2, bovenaan).

export default function NewGameScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { rematch } = useLocalSearchParams<{ rematch?: string }>();
  const { home, refresh, showToast } = useSession();
  const mat = home?.me.profile?.mat ?? DEFAULT_MAT;

  const me: SchussPlayer | null = home?.me.profile
    ? {
        userId: home.me.userId,
        name: home.me.name,
        initials: home.me.initials,
        rating: home.me.profile.rating,
        games: home.me.profile.games,
        wins: home.me.profile.wins,
        kring: home.me.profile.kring,
      }
    : null;

  const [slots, setSlots] = useState<Slots>(() => {
    const r = rematch === '1' ? home?.rematch : null;
    if (r && r.team1.length === 2 && r.team2.length === 2) {
      const mine = r.team1.find((p) => p.userId === me?.userId) ?? r.team1[0];
      const mate = r.team1.find((p) => p.userId !== mine.userId) ?? null;
      return [mine, mate, r.team2[0], r.team2[1]];
    }
    return [me, null, null, null];
  });
  const [winner, setWinner] = useState<1 | 2 | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const complete = slots.every(Boolean) && winner !== null;

  const choose = (index: number, player: SchussPlayer) => {
    setSlots((current) => {
      const next = [...current] as Slots;
      next[index] = player;
      return next;
    });
    setPicking(null);
  };

  const pickWinner = (team: 1 | 2) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWinner((w) => (w === team ? null : team));
  };

  const submit = async () => {
    if (!complete) return;
    setBusy(true);
    try {
      const result = await schuss.createGame({
        team1: [slots[0]!.userId, slots[1]!.userId],
        team2: [slots[2]!.userId, slots[3]!.userId],
        winnerTeam: winner!,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const missing = Math.max(0, 3 - result.game.approvals);
      showToast(
        result.game.status === 'verified'
          ? result.merged
            ? 'Iemand had het al ingegeven. Met jou erbij telt het.'
            : 'Ingegeven en bevestigd. Je Elo is bijgewerkt.'
          : result.merged
            ? `Al ingegeven door ${firstName(result.game.createdBy.name)}: jij bevestigde. Nog ${missing} nodig.`
            : `Ingegeven. Nog ${missing} bevestigingen nodig.`,
      );
      await refresh();
      router.back();
    } catch (error) {
      Alert.alert('Niet ingegeven', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const hint =
    slots.filter(Boolean).length < 4
      ? 'Tik op een lege hoek om een speler te kiezen'
      : winner === null
        ? 'Tik op de helft van het team dat won'
        : winner === 1
          ? 'Jullie wonnen'
          : 'Zij wonnen';

  return (
    <View style={[styles.root, { paddingTop: insets.top + S.sm, paddingBottom: insets.bottom + S.md }]}>
      <View style={styles.head}>
        <Text style={styles.title}>Potje ingeven</Text>
        <Pressable accessibilityLabel="Sluiten" hitSlop={12} onPress={() => router.back()} style={styles.close}>
          <X color="#fff" size={22} />
        </Pressable>
      </View>

      <Text style={styles.hint}>{hint}</Text>

      <View style={styles.mat}>
        <SchussMat mat={mat} style={StyleSheet.absoluteFill} />
        <MatHalf
          team={2}
          label="Zij"
          won={winner === 2}
          lost={winner === 1}
          players={[slots[2], slots[3]]}
          onPickWinner={() => pickWinner(2)}
          onPickSlot={(i) => setPicking(2 + i)}
        />
        <MatHalf
          team={1}
          label="Wij"
          won={winner === 1}
          lost={winner === 2}
          players={[slots[0], slots[1]]}
          fixedFirst
          onPickWinner={() => pickWinner(1)}
          onPickSlot={(i) => setPicking(i)}
        />
      </View>

      <Button
        big
        kind={complete ? 'lager' : 'light'}
        label="Ingeven"
        onPress={submit}
        busy={busy}
        disabled={!complete}
        style={{ marginTop: S.lg }}
      />

      <PlayerPicker
        visible={picking !== null}
        exclude={slots.filter(Boolean).map((p) => p!.userId)}
        onClose={() => setPicking(null)}
        onChoose={(p) => picking !== null && choose(picking, p)}
      />
    </View>
  );
}

function MatHalf({
  team,
  label,
  won,
  lost,
  players,
  fixedFirst = false,
  onPickWinner,
  onPickSlot,
}: {
  team: 1 | 2;
  label: string;
  won: boolean;
  lost: boolean;
  players: [SchussPlayer | null, SchussPlayer | null];
  fixedFirst?: boolean;
  onPickWinner: () => void;
  onPickSlot: (index: 0 | 1) => void;
}) {
  const top = team === 2;

  const slot = (i: 0 | 1) => {
    const p = players[i];
    const locked = fixedFirst && i === 0;
    return (
      <Pressable
        key={i}
        accessibilityLabel={p ? `${p.name}, tik om te wisselen` : 'Speler kiezen'}
        disabled={locked}
        onPress={() => onPickSlot(i)}
        style={styles.slot}
        hitSlop={8}
      >
        {p ? (
          <Cap size={58} color={p.kring?.color} color2={p.kring?.color2} initials={p.initials} ring={won ? 'lager' : null} />
        ) : (
          <Cap size={58} empty />
        )}
        <Text style={styles.slotName} numberOfLines={1}>
          {p ? (locked ? 'Jij' : firstName(p.name)) : 'Kies'}
        </Text>
      </Pressable>
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} wonnen`}
      accessibilityState={{ selected: won }}
      onPress={onPickWinner}
      style={[styles.half, top ? styles.halfTop : styles.halfBottom, won && styles.halfWon, lost && styles.halfLost]}
    >
      <View style={[styles.slots, top ? { top: 10 } : { bottom: 10 }]}>
        {slot(0)}
        {slot(1)}
      </View>

      <View style={[styles.labelWrap, top ? { bottom: 12 } : { top: 12 }]} pointerEvents="none">
        <Text style={[styles.teamLabel, won && styles.teamLabelWon]}>{won ? `${label} wonnen` : label}</Text>
      </View>
    </Pressable>
  );
}

function PlayerPicker({
  visible,
  exclude,
  onClose,
  onChoose,
}: {
  visible: boolean;
  exclude: string[];
  onClose: () => void;
  onChoose: (player: SchussPlayer) => void;
}) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<SchussPlayer[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        try {
          const result = await schuss.players(query);
          if (!cancelled) {
            setPlayers(result.players);
            setError(null);
          }
        } catch (e) {
          if (!cancelled) setError(errorMessage(e));
        }
      },
      query ? 220 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, visible]);

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const list = useMemo(() => (players ?? []).filter((p) => !exclude.includes(p.userId)), [players, exclude]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + S.md }]}>
          <View style={styles.grabber} />
          <View style={styles.search}>
            <Search color={C.inkFaint} size={18} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Zoek op naam"
              placeholderTextColor={C.inkFaint}
              autoCorrect={false}
              style={styles.searchInput}
              returnKeyType="search"
            />
          </View>
          <Text style={styles.sheetNote}>
            {query ? 'Spelers die meedoen' : 'Recent met jou gespeeld, en spelers van je kring'}
          </Text>
          {players === null && !error ? (
            <ActivityIndicator color={C.glass} style={{ marginTop: S.xl }} />
          ) : error ? (
            <Text style={[styles.sheetNote, { color: C.cap }]}>{error}</Text>
          ) : (
            <FlatList
              data={list}
              keyExtractor={(p) => p.userId}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 420 }}
              ListEmptyComponent={
                <Text style={styles.sheetNote}>
                  {query
                    ? 'Niemand gevonden. Wie meespeelt, moet de app eerst één keer openen en een kring kiezen.'
                    : 'Nog niemand. Zoek op naam.'}
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onChoose(item);
                  }}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.foam }]}
                >
                  <Cap size={40} color={item.kring?.color} color2={item.kring?.color2} initials={item.initials} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    <Text style={styles.rowMeta}>{item.kring?.name ?? 'Geen kring'}</Text>
                  </View>
                  <Text style={styles.rowRating}>{item.rating}</Text>
                </Pressable>
              )}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.glassDeep, paddingHorizontal: S.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: S.md },
  title: { fontFamily: F.display, fontSize: 30, color: '#fff' },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mat: { flex: 1, borderRadius: 20, overflow: 'hidden' },
  half: { flex: 1, position: 'relative', borderWidth: 3, borderColor: 'transparent' },
  halfTop: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  halfBottom: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  halfWon: { borderColor: C.lager, backgroundColor: 'rgba(242,183,5,0.12)' },
  halfLost: { backgroundColor: 'rgba(0,0,0,0.5)' },
  // Naast de smalle mat, bij het uiteinde waar het team staat.
  slots: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  slot: { alignItems: 'center', width: 68, gap: 4 },
  slotName: { fontFamily: F.displayBold, fontSize: 16, color: '#fff' },
  // Links naast de mat, zodat het midden vrij blijft voor het schild.
  labelWrap: { position: 'absolute', left: 10 },
  teamLabel: {
    fontFamily: F.display,
    fontSize: 22,
    color: '#fff',
    backgroundColor: 'rgba(10,20,15,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  teamLabelWon: { color: C.ink, backgroundColor: C.lager },
  hint: { fontFamily: F.bodyMedium, fontSize: 14, color: 'rgba(255,255,255,0.75)', marginBottom: S.sm },
  scrim: { flex: 1, backgroundColor: 'rgba(5,20,14,0.5)' },
  sheet: {
    backgroundColor: C.paper,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: S.lg,
    paddingTop: S.sm,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: S.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.foam,
    borderRadius: 12,
    paddingHorizontal: S.md,
  },
  searchInput: { flex: 1, height: 46, fontFamily: F.body, fontSize: 17, color: C.ink },
  sheetNote: { fontFamily: F.body, fontSize: 13, color: C.inkSoft, marginVertical: S.md, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8, borderRadius: 12 },
  rowName: { fontFamily: F.bodyBold, fontSize: 16, color: C.ink },
  rowMeta: { fontFamily: F.body, fontSize: 13, color: C.inkSoft },
  rowRating: { fontFamily: F.display, fontSize: 22, color: C.glass },
});
