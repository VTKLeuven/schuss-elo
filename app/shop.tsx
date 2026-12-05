import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Check, Coins, X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '../src/api/client';
import { SCHUSS_COINS_LOSS, SCHUSS_COINS_WIN, type SchussShopItem } from '../src/api/contract';
import { schuss } from '../src/api/schuss';
import { MAT_ASPECT, SchussMat } from '../src/components/SchussMat';
import { Button, ErrorNote, Loading } from '../src/components/ui';
import { Alert } from '../src/dialog';
import { useSession } from '../src/state/session';
import { useResource } from '../src/state/useResource';
import { C, F, S } from '../src/theme';

/**
 * De shop: muntjes uitgeven aan een andere mat. Je verdient muntjes met elk
 * bevestigd potje, meer als je wint. De mat die je kiest, ligt onder je potjes
 * als je er een ingeeft, en de anderen zien ze op je profiel. Een kringmat
 * draagt het schild van je kring.
 */
export default function ShopScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refresh, showToast } = useSession();
  const shop = useResource(() => schuss.shop(), []);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (item: SchussShopItem) => {
    if (item.equipped) return;
    const buying = !item.owned;
    const run = async () => {
      setBusy(item.id);
      try {
        const next = buying ? await schuss.buyMat(item.id) : await schuss.useMat(item.id);
        shop.setData(next);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast(buying ? `${item.name} gekocht. Ze ligt al klaar.` : `Je speelt nu op ${item.name}.`);
        void refresh();
      } catch (error) {
        Alert.alert(buying ? 'Niet gekocht' : 'Niet gelukt', errorMessage(error));
      } finally {
        setBusy(null);
      }
    };
    if (buying) {
      Alert.alert(`${item.name} kopen?`, `Dat kost ${item.price} muntjes.`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Kopen', onPress: () => void run() },
      ]);
    } else {
      await run();
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + S.md }]}>
      <View style={styles.head}>
        <Text style={styles.title}>Shop</Text>
        <Pressable accessibilityLabel="Sluiten" hitSlop={12} onPress={() => router.back()} style={styles.close}>
          <X color={C.ink} size={22} />
        </Pressable>
      </View>

      {shop.error && !shop.data ? (
        <View style={{ padding: S.lg }}>
          <ErrorNote message={shop.error} onRetry={shop.reload} />
        </View>
      ) : !shop.data ? (
        <Loading />
      ) : (
        <FlatList
          data={shop.data.items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: insets.bottom + 40, gap: S.lg }}
          ListHeaderComponent={
            <View style={styles.wallet}>
              <View style={styles.coin}>
                <Coins color={C.ink} size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.coins}>{shop.data.coins} muntjes</Text>
                <Text style={styles.walletNote}>
                  +{SCHUSS_COINS_WIN} per gewonnen potje, +{SCHUSS_COINS_LOSS} als je verliest.
                </Text>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const affordable = item.owned || shop.data!.coins >= item.price;
            return (
              <View style={styles.item}>
                <SchussMat mat={item} orientation="horizontal" style={styles.mat} />
                <View style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemMeta}>
                      {item.equipped
                        ? 'Je speelt erop'
                        : item.owned
                          ? item.price === 0
                            ? 'Gratis'
                            : 'Gekocht'
                          : `${item.price} muntjes`}
                    </Text>
                  </View>
                  {item.equipped ? (
                    <View style={styles.equipped}>
                      <Check color={C.win} size={18} />
                      <Text style={styles.equippedText}>Gekozen</Text>
                    </View>
                  ) : (
                    <Button
                      kind={item.owned ? 'ghost' : 'lager'}
                      label={item.owned ? 'Gebruiken' : affordable ? 'Kopen' : `Nog ${item.price - shop.data!.coins}`}
                      onPress={() => void act(item)}
                      busy={busy === item.id}
                      disabled={!affordable}
                      style={{ minWidth: 120 }}
                    />
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.foam },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.lg, marginBottom: S.md },
  title: { fontFamily: F.display, fontSize: 34, color: C.ink },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  wallet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    backgroundColor: C.glass,
    borderRadius: 18,
    padding: S.lg,
  },
  coin: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.lager, alignItems: 'center', justifyContent: 'center' },
  coins: { fontFamily: F.display, fontSize: 28, color: '#fff' },
  walletNote: { fontFamily: F.body, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  item: { backgroundColor: C.paper, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: S.md, gap: S.md },
  mat: { aspectRatio: MAT_ASPECT },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  itemName: { fontFamily: F.display, fontSize: 22, color: C.ink },
  itemMeta: { fontFamily: F.body, fontSize: 14, color: C.inkSoft },
  equipped: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: S.md },
  equippedText: { fontFamily: F.displayBold, fontSize: 16, color: C.win },
});
