import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '../src/dialog';
import { errorMessage } from '../src/api/client';
import type { SchussKringWithCount } from '../src/api/contract';
import { schuss } from '../src/api/schuss';
import { Cap } from '../src/components/Cap';
import { KringShield } from '../src/components/KringShield';
import { Body, Button, ErrorNote, Loading, Title } from '../src/components/ui';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';

/**
 * Bij welke kring je hoort. De eerste keer is dit de drempel naar de app: zonder
 * keuze ben je nog geen speler en kan niemand je toevoegen aan een potje. "Geen
 * kring" mag ook. Staat de jouwe er niet bij, dan voeg je ze toe; dezelfde naam
 * twee keer ingeven geeft dezelfde kring.
 */
export default function KringScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { home, refresh, status } = useSession();
  const first = status === 'needsKring';
  const current = home?.me.profile?.kring?.id ?? null;

  const [kringen, setKringen] = useState<SchussKringWithCount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    schuss
      .kringen()
      .then((r) => {
        setKringen(r.kringen);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));

  useEffect(() => {
    void load();
  }, []);

  const pick = async (kringId: string | null) => {
    setBusy(kringId ?? 'none');
    try {
      await schuss.setKring(kringId);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      if (first) router.replace('/');
      else router.back();
    } catch (e) {
      Alert.alert('Niet gelukt', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const add = async () => {
    const name = filter.trim();
    setBusy('new');
    try {
      const kring = await schuss.createKring(name);
      await pick(kring.id);
    } catch (e) {
      Alert.alert('Niet toegevoegd', errorMessage(e));
      setBusy(null);
    }
  };

  const q = filter.trim().toLowerCase();
  const shown = (kringen ?? []).filter((k) => !q || k.name.toLowerCase().includes(q));
  const exact = (kringen ?? []).some((k) => k.name.toLowerCase() === q);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { paddingTop: insets.top + S.xl }]}
    >
      <Title>{first ? 'Welkom. Van welke kring ben je?' : 'Je kring'}</Title>
      <Body style={{ color: C.inkSoft, marginTop: S.sm }}>
        Je kring staat naast je naam en telt mee in de stand van de kringen. Wijzigen kan altijd.
      </Body>

      <TextInput
        value={filter}
        onChangeText={setFilter}
        placeholder="Zoek of typ je kring"
        placeholderTextColor={C.inkFaint}
        autoCorrect={false}
        style={styles.input}
      />

      {error ? <ErrorNote message={error} onRetry={load} /> : null}
      {!kringen && !error ? <Loading /> : null}

      <FlatList
        data={shown}
        keyExtractor={(k) => k.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 6, paddingBottom: insets.bottom + S.xl }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => void pick(item.id)}
            disabled={busy !== null}
            style={({ pressed }) => [styles.row, item.id === current && styles.rowCurrent, pressed && { opacity: 0.8 }]}
          >
            <KringShield kring={item} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>
                {item.members === 0 ? 'Nog niemand' : `${item.members} ${item.members === 1 ? 'speler' : 'spelers'}`}
              </Text>
            </View>
            {item.id === current ? <Check color={C.glass} size={22} strokeWidth={3} /> : null}
          </Pressable>
        )}
        ListFooterComponent={
          kringen ? (
            <View style={{ gap: S.sm, marginTop: S.md }}>
              {q.length >= 2 && !exact ? (
                <Button label={`"${filter.trim()}" toevoegen`} onPress={() => void add()} busy={busy === 'new'} />
              ) : null}
              <Button kind="ghost" label="Geen kring" onPress={() => void pick(null)} busy={busy === 'none'} />
            </View>
          ) : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.foam, paddingHorizontal: S.xl },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper,
    paddingHorizontal: S.md,
    fontFamily: F.body,
    fontSize: 17,
    color: C.ink,
    marginVertical: S.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.paper,
    borderRadius: 14,
    padding: S.md,
    borderWidth: 1,
    borderColor: C.line,
  },
  rowCurrent: { borderColor: C.glass, borderWidth: 2 },
  name: { fontFamily: F.bodyBold, fontSize: 17, color: C.ink },
  meta: { fontFamily: F.body, fontSize: 13, color: C.inkSoft },
});
