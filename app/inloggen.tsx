import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '../src/api/client';
import { schuss } from '../src/api/schuss';
import { Field } from '../src/components/Field';
import { Body, Button, Title } from '../src/components/ui';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';

/** Inloggen met het e-mailadres en wachtwoord van je Schuss-account. */
export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn(await schuss.login({ email, password }));
      router.dismissAll();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.foam }}>
      <ScrollView contentContainerStyle={[styles.root, { paddingTop: insets.top + S.lg }]} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityLabel="Sluiten" hitSlop={12} onPress={() => router.back()} style={styles.close}>
          <X color={C.ink} size={22} />
        </Pressable>
        <Title>Inloggen</Title>
        <Field
          label="E-mailadres"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
        />
        <Field
          label="Wachtwoord"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button big label="Inloggen" onPress={() => void submit()} busy={busy} disabled={!email || !password} />
        <Body style={{ color: C.inkSoft }}>Nog geen account?</Body>
        <Button kind="ghost" label="Account maken" onPress={() => router.replace('/registreren')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { padding: S.xl, gap: S.lg },
  close: { alignSelf: 'flex-end' },
  error: { fontFamily: F.bodyMedium, fontSize: 15, color: C.cap },
});
