import type { AlertButton } from 'react-native';

/**
 * `Alert.alert` van React Native doet in de browser niets. Deze versie gebruikt
 * `confirm` en `alert` van de browser, met dezelfde aanroep: een knop met
 * `style: 'cancel'` is "Annuleren", de andere knop wordt "OK".
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const text = message ? `${title}\n\n${message}` : title;
    const actions = (buttons ?? []).filter((b) => b.style !== 'cancel');
    if (actions.length === 0) {
      globalThis.alert?.(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    const ok = globalThis.confirm?.(text) ?? false;
    if (ok) actions[actions.length - 1].onPress?.();
    else buttons?.find((b) => b.style === 'cancel')?.onPress?.();
  },
};
