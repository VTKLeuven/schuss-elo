import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { C, F, S } from '../theme';

/** Een invoerveld met een label erboven, voor de loginformulieren. */
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={C.inkFaint} {...props} style={[styles.input, props.style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontFamily: F.bodyBold, fontSize: 14, color: C.ink },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.paper,
    paddingHorizontal: S.md,
    fontFamily: F.body,
    fontSize: 17,
    color: C.ink,
  },
});
