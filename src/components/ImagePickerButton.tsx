import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from '@/components/Icon';
import { pickImage, type ImageSourceChoice, type PickedImage } from '@/lib/imagePicker';
import type { UploadKind } from '@/lib/uploads';
import { Colors, Fonts, Radius, Spacing } from '@/theme';

type Props = {
  /** What the image is for: sets its crop and size (UPLOAD_SETTINGS). */
  kind: UploadKind;
  label: string;
  onPicked: (image: PickedImage) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Asks where the image comes from. On the web (development only) it goes straight to the file picker. */
function askSource(): Promise<ImageSourceChoice | null> {
  if (Platform.OS === 'web') return Promise.resolve('library');
  return new Promise((resolve) => {
    Alert.alert(
      'Elegir imagen',
      undefined,
      [
        { text: 'Elegir de la galería', onPress: () => resolve('library') },
        { text: 'Hacer una foto', onPress: () => resolve('camera') },
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}

/**
 * Button that lets the user choose an image from the device (gallery or camera), already
 * cropped and shrunk for `kind`. It does not upload it: that is up to the screen (useUploadImage).
 */
export function ImagePickerButton({ kind, label, onPicked, disabled, style }: Props) {
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    const source = await askSource();
    if (!source) return;
    setBusy(true);
    try {
      const result = await pickImage(source, kind);
      if (result.status === 'picked') onPicked(result.image);
      else if (result.status === 'denied') {
        Alert.alert(
          source === 'camera' ? 'Sin acceso a la cámara' : 'Sin acceso a tus fotos',
          'Puedes darle permiso a Narrathia desde los ajustes del teléfono.',
          [
            { text: 'Ahora no', style: 'cancel' },
            { text: 'Abrir ajustes', onPress: () => void Linking.openSettings() },
          ],
        );
      } else if (result.status === 'too-large') {
        Alert.alert('La imagen es demasiado grande', 'Prueba con otra imagen.');
      }
    } catch {
      Alert.alert('No se pudo abrir la imagen', 'Prueba con otra imagen.');
    } finally {
      setBusy(false);
    }
  };

  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={() => void choose()}
      style={({ pressed }) => [styles.button, inactive && styles.disabled, pressed && styles.pressed, style]}
    >
      {busy ? <ActivityIndicator color={Colors.primary} size="small" /> : <Icon name="camera" size={18} color={Colors.primary} />}
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  text: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
});
