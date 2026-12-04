import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { C, F, S } from '../theme';

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Heading({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.heading, style]}>{children}</Text>;
}

export function Body({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[styles.body, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Small({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[styles.small, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

type ButtonKind = 'lager' | 'glass' | 'ghost' | 'cap' | 'light';

export function Button({
  label,
  onPress,
  kind = 'lager',
  icon,
  busy = false,
  disabled = false,
  style,
  big = false,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  big?: boolean;
}) {
  const palette = BUTTONS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        big && styles.buttonBig,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.92 },
        (disabled || busy) && { opacity: 0.5 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon}
          <Text style={[styles.buttonLabel, big && styles.buttonLabelBig, { color: palette.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const BUTTONS: Record<ButtonKind, { bg: string; fg: string; border: string }> = {
  lager: { bg: C.lager, fg: C.ink, border: C.lager },
  glass: { bg: C.glass, fg: '#FFFFFF', border: C.glass },
  ghost: { bg: 'transparent', fg: C.ink, border: C.line },
  cap: { bg: C.paper, fg: C.cap, border: C.capSoft },
  light: { bg: 'rgba(255,255,255,0.12)', fg: '#FFFFFF', border: 'rgba(255,255,255,0.22)' },
};

export function Loading({ dark = false }: { dark?: boolean }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={dark ? '#FFFFFF' : C.glass} />
    </View>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.error}>
      <Body style={{ color: C.cap, flex: 1 }}>{message}</Body>
      {onRetry ? <Button kind="ghost" label="Opnieuw" onPress={onRetry} /> : null}
    </View>
  );
}

/** Een witte plaat op de schuimkleur. Bewust met een rand en zonder schaduw. */
export function Plate({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.plate, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  title: { fontFamily: F.display, fontSize: 40, lineHeight: 42, color: C.ink, letterSpacing: -0.3 },
  heading: { fontFamily: F.displayBold, fontSize: 22, lineHeight: 26, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 22, color: C.ink },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.inkSoft },
  button: {
    minHeight: 46,
    paddingHorizontal: S.lg,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.sm,
  },
  buttonBig: { minHeight: 58, borderRadius: 18 },
  buttonLabel: { fontFamily: F.displayBold, fontSize: 18, letterSpacing: 0.2 },
  buttonLabelBig: { fontSize: 21 },
  loading: { padding: S.xxl, alignItems: 'center' },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    padding: S.md,
    borderRadius: 12,
    backgroundColor: C.capSoft,
  },
  plate: {
    backgroundColor: C.paper,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
  },
});
