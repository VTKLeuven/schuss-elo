import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Alert } from '../../src/dialog';
import { schuss } from '../../src/api/schuss';
import { PlayerView } from '../../src/components/PlayerView';
import { Button, ErrorNote, Loading, Small } from '../../src/components/ui';
import { useSession } from '../../src/state/session';
import { useResource } from '../../src/state/useResource';
import { baseUrl, errorMessage } from '../../src/api/client';
import { C, S } from '../../src/theme';

/** Jij: hetzelfde als het profiel van een ander, met je instellingen eronder. */
export default function MeScreen() {
  const router = useRouter();
  const { home, signOut } = useSession();
  const userId = home?.me.userId;
  const profile = useResource(() => schuss.player(userId!), [userId]);

  if (profile.error && !profile.data)
    return (
      <View style={{ padding: S.lg, paddingTop: 80 }}>
        <ErrorNote message={profile.error} onRetry={profile.reload} />
      </View>
    );
  if (!profile.data) return <Loading />;

  const confirmSignOut = () =>
    Alert.alert('Uitloggen?', 'Je potjes en je Elo blijven bewaard.', [
      { text: 'Annuleren', style: 'cancel' },
      { text: 'Uitloggen', style: 'destructive', onPress: () => void signOut() },
    ]);

  const confirmDelete = () =>
    Alert.alert(
      'Account verwijderen?',
      'Je naam, e-mailadres en wachtwoord worden gewist en je verdwijnt uit de ranglijsten. Potjes die je speelde, blijven voor de anderen staan, zonder je naam. Dit kan niet ongedaan gemaakt worden.',
      [
        { text: 'Annuleren', style: 'cancel' },
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await schuss.deleteAccount();
              await signOut();
            } catch (error) {
              Alert.alert('Niet verwijderd', errorMessage(error));
            }
          },
        },
      ],
    );

  return (
    <PlayerView
      profile={profile.data}
      refreshing={profile.refreshing}
      onRefresh={profile.reload}
      matAction={
        <Button
          kind="glass"
          label={`Naar de shop, ${home?.me.profile?.coins ?? 0} muntjes`}
          onPress={() => router.push('/shop')}
        />
      }
    >
      <View style={styles.settings}>
        <Button kind="ghost" label="Kring wijzigen" onPress={() => router.push('/kring')} />
        <Button kind="ghost" label="Uitloggen" onPress={confirmSignOut} />
        <Button kind="cap" label="Account verwijderen" onPress={confirmDelete} />
        <Small style={styles.server}>Server: {baseUrl()}</Small>
      </View>
    </PlayerView>
  );
}

const styles = StyleSheet.create({
  settings: { gap: S.sm, paddingTop: S.md, borderTopWidth: 1, borderColor: C.line },
  server: { marginTop: S.md },
});
