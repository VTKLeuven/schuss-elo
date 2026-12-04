import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '../src/api/client';
import { SCHUSS_PASSWORD_MIN } from '../src/api/contract';
import { schuss } from '../src/api/schuss';
import { Field } from '../src/components/Field';
import { Body, Button, Title } from '../src/components/ui';
import { useSession } from '../src/state/session';
import { C, F, S } from '../src/theme';

/**
 * Een account maken: naam, e-mail, wachtwoord. Je naam is wat de anderen zien in
 * de ranglijst en wanneer ze je zoeken om aan een potje toe te voegen, dus je
 * echte voor- en achternaam werkt het best. Daarna vraagt de app je kring.
 */
export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length >= 2 && email.includes('@') && password.length >= SCHUSS_PASSWORD_MIN;

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(await schuss.register({ name, email, password }));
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
        <Title>Account maken</Title>
        <Body style={{ color: C.inkSoft, marginTop: -S.sm }}>
          Je naam zien de anderen in de ranglijst en wanneer ze je aan een potje toevoegen.
        </Body>
        <Field
          label="Voor- en achternaam"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
        />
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
          label={`Wachtwoord, minstens ${SCHUSS_PASSWORD_MIN} tekens`}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button big label="Account maken" onPress={() => void submit()} busy={busy} disabled={!valid} />
        <Button kind="ghost" label="Ik heb al een account" onPress={() => router.replace('/inloggen')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { padding: S.xl, gap: S.lg },
  close: { alignSelf: 'flex-end' },
  error: { fontFamily: F.bodyMedium, fontSize: 15, color: C.cap },
});
