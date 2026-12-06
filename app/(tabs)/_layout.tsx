import { Redirect, Tabs } from 'expo-router';
import { Beer, Trophy, UserRound } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Body, Loading, Title } from '../../src/components/ui';
import { useSession } from '../../src/state/session';
import { C, F, S } from '../../src/theme';

/**
 * Drie tabs: Potjes (ingeven en bevestigen), Ranglijst en Jij. Wie niet is
 * ingelogd, ziet het welkomscherm; wie nog geen kring koos, eerst de kringkeuze.
 */
export default function TabsLayout() {
  const { status, home, refresh } = useSession();
  const insets = useSafeAreaInsets();

  if (status === 'loading') return <Loading />;
  if (status === 'out') return <Redirect href="/welkom" />;
  if (status === 'needsKring') return <Redirect href="/kring" />;
  if (status === 'offline')
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: S.xl, gap: S.lg }}>
        <Title>Geen verbinding</Title>
        <Body>De server antwoordt niet. Controleer je internet, of het serveradres als je lokaal test.</Body>
        <Button label="Opnieuw proberen" onPress={() => void refresh()} />
      </View>
    );

  const toApprove = home?.toApprove.length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.glass,
        tabBarInactiveTintColor: C.inkFaint,
        tabBarStyle: {
          backgroundColor: C.paper,
          borderTopColor: C.line,
          height: 58 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: { fontFamily: F.displayBold, fontSize: 13 },
        tabBarBadgeStyle: { backgroundColor: C.lager, color: C.ink, fontFamily: F.displayBold },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Potjes',
          tabBarIcon: ({ color }) => <Beer color={color} size={24} />,
          tabBarBadge: toApprove > 0 ? toApprove : undefined,
        }}
      />
      <Tabs.Screen
        name="ranglijst"
        options={{ title: 'Ranglijst', tabBarIcon: ({ color }) => <Trophy color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="profiel"
        options={{ title: 'Jij', tabBarIcon: ({ color }) => <UserRound color={color} size={24} /> }}
      />
    </Tabs>
  );
}
