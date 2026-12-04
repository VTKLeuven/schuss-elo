import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cap } from '../src/components/Cap';
import { MatBackdrop } from '../src/components/SchussMat';
import { C, F, S } from '../src/theme';

/**
 * Wie begint? Zoals Chwazi: iedereen legt een vinger op het scherm, en na een
 * korte stilte kiest de telefoon er één.
 *
 * In de regels van de schietmat beslist blad-steen-schaar welk team begint, en
 * kiest dat team daarna wie eerst schiet. Dit doet beide in één keer: de
 * gekozen vinger begint, en zijn team dus ook. "Teams maken" verdeelt de vingers
 * in twee kleuren, om de twee-tegen-twee te loten.
 *
 * Elke vinger krijgt een kroonkurk. Komt er een vinger bij of gaat er een weg,
 * dan begint het aftellen opnieuw: zo kan niemand op het laatste moment nog
 * snel aansluiten of afhaken. Bewegen mag wel.
 */

type Mode = 'one' | 'teams';
type Finger = { id: number; x: number; y: number; color: string; order: number };

const WAIT_MS = 2000;
const FINGER_COLORS = ['#FFD23F', '#2E86DE', '#E84393', '#1B998B', '#F39C12', '#8E44AD', '#D7263D', '#76B041', '#00A8CC', '#A0522D'];
const CAP = 92;

export default function WhoStartsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('one');
  const [fingers, setFingers] = useState<Finger[]>([]);
  /** Na het kiezen: de gekozen vinger, of per vinger zijn team. */
  const [result, setResult] = useState<{ chosen?: number; teams?: Record<number, 1 | 2> } | null>(null);

  const fingersRef = useRef<Finger[]>([]);
  const resultRef = useRef(result);
  resultRef.current = result;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextOrder = useRef(0);
  const progress = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => () => clearTimer(), []);

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function choose() {
    const list = fingersRef.current;
    if (list.length < 2) return;
    if (mode === 'one') {
      const chosen = list[Math.floor(Math.random() * list.length)].id;
      setResult({ chosen });
    } else {
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      const teams: Record<number, 1 | 2> = {};
      shuffled.forEach((f, i) => (teams[f.id] = i % 2 === 0 ? 1 : 2));
      setResult({ teams });
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    reveal.setValue(0);
    Animated.spring(reveal, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
  }

  /** Er kwam een vinger bij of er ging er een weg: opnieuw aftellen. */
  function restartCountdown() {
    clearTimer();
    progress.stopAnimation();
    progress.setValue(0);
    if (fingersRef.current.length >= 2 && !resultRef.current) {
      Animated.timing(progress, { toValue: 1, duration: WAIT_MS, easing: Easing.linear, useNativeDriver: true }).start();
      timer.current = setTimeout(choose, WAIT_MS);
    }
  }

  function sync(event: GestureResponderEvent) {
    // Een array op iOS en Android, een `TouchList` in de browser.
    const touches = Array.from(event.nativeEvent.touches ?? []);
    const previous = fingersRef.current;
    const used = new Set(previous.map((f) => f.color));
    const next: Finger[] = touches.map((t) => {
      const id = Number(t.identifier);
      const known = previous.find((f) => f.id === id);
      if (known) return { ...known, x: t.pageX, y: t.pageY };
      const color = FINGER_COLORS.find((c) => !used.has(c)) ?? FINGER_COLORS[nextOrder.current % FINGER_COLORS.length];
      used.add(color);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return { id, x: t.pageX, y: t.pageY, color, order: nextOrder.current++ };
    });

    const changed =
      next.length !== previous.length || next.some((f) => !previous.some((p) => p.id === f.id));
    fingersRef.current = next;
    setFingers(next);

    if (next.length === 0) {
      // Iedereen liet los: na het resultaat even laten staan, dan klaar voor een nieuwe ronde.
      clearTimer();
      progress.setValue(0);
      if (resultRef.current) setTimeout(() => fingersRef.current.length === 0 && setResult(null), 700);
      return;
    }
    if (changed && !resultRef.current) restartCountdown();
  }

  const counting = fingers.length >= 2 && !result;
  const instruction = result
    ? mode === 'one'
      ? 'Die vinger begint'
      : 'Goud tegen rood'
    : fingers.length === 0
      ? 'Iedereen een vinger op het scherm'
      : fingers.length === 1
        ? 'Nog iemand'
        : 'Stil houden…';

  return (
    <View
      style={styles.root}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onTouchStart={sync}
      onTouchMove={sync}
      onTouchEnd={sync}
      onTouchCancel={sync}
    >
      <MatBackdrop />

      <View style={[styles.head, { paddingTop: insets.top + S.sm }]}>
        <Pressable accessibilityLabel="Sluiten" hitSlop={12} onPress={() => router.back()} style={styles.close}>
          <X color="#fff" size={22} />
        </Pressable>
        <View style={styles.segment}>
          {(['one', 'teams'] as Mode[]).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setResult(null);
              }}
              style={[styles.segmentItem, mode === m && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, mode === m && styles.segmentTextActive]}>
                {m === 'one' ? 'Wie begint' : 'Teams maken'}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View pointerEvents="none" style={styles.center}>
        <Text style={styles.instruction}>{instruction}</Text>
        {fingers.length === 0 && !result ? (
          <Text style={styles.sub}>
            {mode === 'one'
              ? 'Na twee seconden stilte kiest de telefoon er één. Die begint, en zijn team dus ook.'
              : 'Na twee seconden stilte worden de vingers in twee teams verdeeld.'}
          </Text>
        ) : null}
      </View>

      {fingers.map((f) => {
        const isChosen = result?.chosen === f.id;
        const team = result?.teams?.[f.id];
        const faded = result?.chosen !== undefined && !isChosen;
        const color = team ? (team === 1 ? C.lager : C.cap) : f.color;
        const scale = isChosen
          ? reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] })
          : pulse.interpolate({ inputRange: [0, 1], outputRange: [1, counting ? 1.06 : 1.03] });
        return (
          <View
            key={f.id}
            pointerEvents="none"
            style={[styles.finger, { left: f.x - CAP, top: f.y - CAP, opacity: faded ? 0.18 : 1 }]}
          >
            {counting ? (
              <Animated.View
                style={[
                  styles.countRing,
                  {
                    borderColor: f.color,
                    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.9] }),
                    transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1.05] }) }],
                  },
                ]}
              />
            ) : null}
            {isChosen ? (
              <Animated.View
                style={[
                  styles.glow,
                  { opacity: reveal, transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.2] }) }] },
                ]}
              />
            ) : null}
            <Animated.View style={{ transform: [{ scale }] }}>
              <Cap size={CAP} color={color} ring={isChosen ? 'lager' : null} />
            </Animated.View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.glassDeep },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: S.lg,
    zIndex: 2,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 3 },
  segmentItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  segmentActive: { backgroundColor: C.lager },
  segmentText: { fontFamily: F.displayBold, fontSize: 16, color: 'rgba(255,255,255,0.75)' },
  segmentTextActive: { color: C.ink },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: S.xxl },
  instruction: { fontFamily: F.display, fontSize: 34, color: '#fff', textAlign: 'center', lineHeight: 38 },
  sub: {
    fontFamily: F.body,
    fontSize: 15,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    marginTop: S.md,
    lineHeight: 21,
    maxWidth: 300,
  },
  finger: {
    position: 'absolute',
    width: CAP * 2,
    height: CAP * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countRing: {
    position: 'absolute',
    width: CAP + 24,
    height: CAP + 24,
    borderRadius: (CAP + 24) / 2,
    borderWidth: 4,
  },
  glow: {
    position: 'absolute',
    width: CAP,
    height: CAP,
    borderRadius: CAP / 2,
    backgroundColor: 'rgba(242,183,5,0.25)',
  },
});
