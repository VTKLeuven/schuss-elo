import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
} from '@expo-google-fonts/barlow';
import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
} from '@expo-google-fonts/barlow-condensed';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { SessionProvider, useSession } from '../src/state/session';
import { C, F } from '../src/theme';

function Toast() {
  const { toast } = useSession();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="none" style={[styles.toast, { bottom: insets.bottom + 84 }]}>
      <Text style={styles.toastText}>{toast}</Text>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: C.glass }} />;

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.foam } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welkom" options={{ animation: 'fade' }} />
          <Stack.Screen name="inloggen" options={{ presentation: 'modal' }} />
          <Stack.Screen name="registreren" options={{ presentation: 'modal' }} />
          <Stack.Screen name="auth" />
          <Stack.Screen name="kring" options={{ presentation: 'modal' }} />
          <Stack.Screen name="nieuw" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: C.glassDeep } }} />
          <Stack.Screen
            name="wie-begint"
            options={{ presentation: 'fullScreenModal', gestureEnabled: false, contentStyle: { backgroundColor: C.glassDeep } }}
          />
          <Stack.Screen name="server" options={{ presentation: 'modal' }} />
          <Stack.Screen name="shop" options={{ presentation: 'modal' }} />
          <Stack.Screen name="potje/[id]" />
          <Stack.Screen name="speler/[id]" />
        </Stack>
        <Toast />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    backgroundColor: C.ink,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  toastText: { color: '#fff', fontFamily: F.bodyMedium, fontSize: 15, textAlign: 'center' },
});
