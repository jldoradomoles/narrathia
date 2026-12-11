import { Alert, Platform } from 'react-native';

type ConfirmOptions = {
  title: string;
  confirmText: string;
  cancelText: string;
};

/**
 * Asks the user to confirm an action and resolves with their answer.
 * Uses the native alert on iOS and Android; on the web (Expo web, only used in development)
 * Alert.alert does nothing, so it falls back to the browser's confirm dialog.
 */
export function confirmAction({ title, confirmText, cancelText }: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(title) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      undefined,
      [
        { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
