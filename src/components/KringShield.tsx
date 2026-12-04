import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SchussKring } from '../api/contract';
import { KRING_SHIELDS } from '../kringShields';
import { Cap } from './Cap';

/**
 * Het schild van een kring. Een kring zonder schild (zelf toegevoegd) krijgt
 * een dop in haar kleuren. `plate` zet het schild op een licht rond plaatje,
 * voor op een donkere ondergrond: sommige schilden (Politika) zijn enkel een
 * donkere omtrek.
 */
export function KringShield({
  kring,
  size = 28,
  plate = false,
  style,
}: {
  kring: Pick<SchussKring, 'slug' | 'color' | 'color2'> | null | undefined;
  size?: number;
  plate?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  if (!kring) return null;
  const source = KRING_SHIELDS[kring.slug];
  if (!source) return <Cap size={size} color={kring.color} color2={kring.color2} style={style} />;
  const image = <Image source={source} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors />;
  if (!plate) return <View style={style}>{image}</View>;
  const outer = size * 1.36;
  return (
    <View
      style={[
        {
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          backgroundColor: 'rgba(255,255,255,0.92)',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {image}
    </View>
  );
}

export function hasShield(slug: string | null | undefined): boolean {
  return !!slug && slug in KRING_SHIELDS;
}
