import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { defaultBaseUrl, baseUrl, setBaseUrl } from '../src/api/client';
import { Body, Button, Title } from '../src/components/ui';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';

/**
 * Met welke site de app praat. Standaard vtk.be; om lokaal te testen vul je hier
 * het adres van een tunnel naar je dev-server in (zie README). Na het wisselen
 * moet je opnieuw inloggen, want het cookie hoort bij de andere site.
 */
export default function ServerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refresh } = useSession();
  const [value, setValue] = useState(baseUrl());

  const save = async (next: string) => {
    setBaseUrl(next);
    await refresh();
    router.back();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + S.xl }]}>
      <Title>Server</Title>
      <Body style={{ color: C.inkSoft }}>
        De site waar de app mee praat. Laat dit op {defaultBaseUrl()}, tenzij je lokaal test.
      </Body>
      <TextInput
        value={value}
        onChangeText={setValue}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder={defaultBaseUrl()}
        style={styles.input}
      />
      <Button label="Opslaan" onPress={() => void save(value)} />
      <Button kind="ghost" label="Terug naar de standaard" onPress={() => void save('')} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.foam, padding: S.xl, gap: S.md },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper,
    paddingHorizontal: S.md,
    fontFamily: F.body,
    fontSize: 16,
    color: C.ink,
  },
});
