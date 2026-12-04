import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { schuss } from '../../src/api/schuss';
import { PlayerView } from '../../src/components/PlayerView';
import { ErrorNote, Loading } from '../../src/components/ui';
import { useResource } from '../../src/state/useResource';
import { S } from '../../src/theme';

export default function PlayerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useResource(() => schuss.player(id), [id]);

  const back = (
    <Pressable accessibilityLabel="Terug" hitSlop={12} onPress={() => router.back()} style={styles.back}>
      <ChevronLeft color="#fff" size={24} />
    </Pressable>
  );

  if (profile.error && !profile.data)
    return (
      <View style={{ padding: S.lg, paddingTop: 80, gap: S.lg }}>
        <ErrorNote message={profile.error} onRetry={profile.reload} />
      </View>
    );
  if (!profile.data) return <Loading />;
  return <PlayerView profile={profile.data} refreshing={profile.refreshing} onRefresh={profile.reload} top={back} />;
}

const styles = StyleSheet.create({
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
