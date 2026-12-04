import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '../src/dialog';
import { baseUrl, errorMessage } from '../src/api/client';
import { schuss } from '../src/api/schuss';
import { Cap } from '../src/components/Cap';
import { MatBackdrop } from '../src/components/SchussMat';
import { Button } from '../src/components/ui';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';
import { loginWithVtk } from '../src/vtkLogin';

/**
 * Wie niet ingelogd is, komt hier. Een eigen account maken kan iedereen, van
 * elke kring; wie een VTK-account heeft, kan daarmee inloggen zonder iets in te
 * vullen. Die knop staat er enkel als de server ze aanbiedt.
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { status, signIn } = useSession();
  const [vtk, setVtk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'in' || status === 'needsKring') router.replace('/');
  }, [status, router]);

  useEffect(() => {
    schuss
      .authConfig()
      .then((c) => setVtk(c.vtk))
      .catch(() => setVtk(false));
  }, []);

  const withVtk = async () => {
    setBusy(true);
    try {
      const session = await loginWithVtk();
      if (session) await signIn(session);
    } catch (error) {
      Alert.alert('Niet ingelogd', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + S.xxl, paddingBottom: insets.bottom + S.lg }]}>
      <MatBackdrop />
      <View style={styles.caps}>
        <Cap size={74} color="#FEF200" color2="#2E3091" initials="VT" style={{ transform: [{ rotate: '-12deg' }] }} />
        <Cap size={58} color="#94325B" color2="#253D6B" initials="ME" style={{ marginTop: 40, marginLeft: -6 }} />
        <Cap size={66} color="#FEEE00" color2="#23A638" initials="EK" style={{ marginTop: -8, marginLeft: 10, transform: [{ rotate: '18deg' }] }} />
        <Cap size={52} color="#0059FE" color2="#FEE700" initials="WI" style={{ marginTop: 52, marginLeft: -4 }} />
      </View>
      <View style={{ flex: 1 }} />
      <Text style={styles.title}>Schuss</Text>
      <Text style={styles.text}>
        Geef je potjes schietmat in, laat ze bevestigen door je tegenstanders, en zie waar je staat tegenover de
        rest van Leuven.
      </Text>
      <View style={styles.actions}>
        <Button big label="Account maken" onPress={() => router.push('/registreren')} />
        <Button big kind="light" label="Ik heb al een account" onPress={() => router.push('/inloggen')} />
        {vtk ? (
          <Button big kind="light" label="Inloggen met VTK" onPress={() => void withVtk()} busy={busy} />
        ) : null}
      </View>
      <Pressable onPress={() => router.push('/server')} hitSlop={8} style={{ marginTop: S.lg }}>
        <Text style={styles.server}>Server: {baseUrl().replace(/^https?:\/\//, '')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.glass, paddingHorizontal: S.xl },
  caps: { flexDirection: 'row', alignItems: 'flex-start', marginTop: S.xl },
  title: { fontFamily: F.display, fontSize: 88, lineHeight: 88, color: C.lager, letterSpacing: -1 },
  text: { fontFamily: F.body, fontSize: 17, lineHeight: 25, color: 'rgba(255,255,255,0.85)', marginTop: S.sm, maxWidth: 340 },
  actions: { gap: S.sm, marginTop: S.xl },
  server: { fontFamily: F.body, fontSize: 13, color: 'rgba(255,255,255,0.45)', textAlign: 'center' },
});
