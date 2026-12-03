import { Alert, Platform } from 'react-native';

/** Alert.alert is a no-op in browsers, so route through window.alert / window.confirm there. */
export function notify(title: string, msg?: string) {
  if (Platform.OS === 'web') { window.alert(msg ? `${title}\n\n${msg}` : title); return; }
  Alert.alert(title, msg);
}

export function ask(title: string, msg: string, okLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${msg}`));
  return new Promise((res) => {
    Alert.alert(title, msg, [
      { text: 'Cancel', style: 'cancel', onPress: () => res(false) },
      { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: () => res(true) },
    ], { cancelable: true, onDismiss: () => res(false) });
  });
}
