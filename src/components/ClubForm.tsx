import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MAX_CLUB_DESCRIPTION, MAX_CLUB_NAME } from '@/api/clubs';
import { useUploadImage } from '@/api/uploads';
import { ClubEmblem } from '@/components/ClubEmblem';
import { ImagePickerButton } from '@/components/ImagePickerButton';
import { Card } from '@/components/ui';
import { CLUB_EMBLEMS, clubEmblemUrl, isClubPhoto } from '@/lib/clubEmblems';
import type { PickedImage } from '@/lib/imagePicker';
import { Colors, Fonts, Radius, Shadows, Spacing } from '@/theme';

export type ClubFormValues = { name: string; description: string; coverUrl: string | null };

/**
 * A club's emblem (or its own photo), name and description, for creating or editing it. The button stays
 * disabled while the name is empty, while `busy`, and (when editing, i.e. `initial.name` is set) while nothing
 * changed. A photo just picked is uploaded on submit, and `onSubmit` gets its URL as `coverUrl`.
 */
export function ClubForm({
  initial,
  submitLabel,
  busyLabel,
  busy,
  error,
  onSubmit,
}: {
  initial: ClubFormValues;
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  error: string | null;
  onSubmit: (values: ClubFormValues) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const { upload, uploading } = useUploadImage();
  // The club's photo: the saved one (only `uri`) or one just picked (with `base64`, not uploaded yet).
  const [photo, setPhoto] = useState<{ uri: string; base64?: string } | null>(
    isClubPhoto(initial.coverUrl) ? { uri: initial.coverUrl } : null,
  );
  const [photoSelected, setPhotoSelected] = useState(isClubPhoto(initial.coverUrl));
  // The emblem (or none) chosen in the grid, used while the photo is not selected.
  const [emblemUrl, setEmblemUrl] = useState<string | null>(isClubPhoto(initial.coverUrl) ? null : initial.coverUrl);
  const [uploadFailed, setUploadFailed] = useState(false);
  const working = busy || uploading;
  const photoToUpload = photoSelected && photo?.base64 ? photo.base64 : null;
  const coverUrl = photoSelected && photo ? photo.uri : emblemUrl;
  const editing = initial.name.length > 0;
  const changed =
    name.trim() !== initial.name.trim() ||
    description.trim() !== initial.description.trim() ||
    coverUrl !== initial.coverUrl ||
    photoToUpload !== null;
  const canSubmit = name.trim().length > 0 && !working && (!editing || changed);

  const chooseEmblem = (url: string | null) => {
    setEmblemUrl(url);
    setPhotoSelected(false);
  };

  const choosePhoto = (image: PickedImage) => {
    setPhoto(image);
    setPhotoSelected(true);
    setUploadFailed(false);
  };

  const submit = async () => {
    setUploadFailed(false);
    let cover = coverUrl;
    if (photoToUpload) {
      try {
        cover = await upload('club', photoToUpload);
        // Uploaded: a second try must not upload it again.
        setPhoto({ uri: cover });
      } catch {
        setUploadFailed(true);
        return;
      }
    }
    onSubmit({ name, description, coverUrl: cover });
  };

  const options: { url: string | null; label: string }[] = [
    { url: null, label: 'Sin emblema' },
    ...CLUB_EMBLEMS.map((e) => ({ url: clubEmblemUrl(e.key), label: `Emblema ${e.label}` })),
  ];

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.section}>
          <Text style={styles.label}>Emblema</Text>
          <View style={styles.grid}>
            {photo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Foto del club"
                accessibilityState={{ selected: photoSelected }}
                onPress={() => setPhotoSelected(true)}
                style={[styles.option, photoSelected && styles.optionSelected]}
              >
                <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <ClubEmblem coverUrl={null} photoUri={photo.uri} size={52} />
                </View>
              </Pressable>
            ) : null}
            {options.map((o) => {
              const selected = !photoSelected && emblemUrl === o.url;
              return (
                <Pressable
                  key={o.label}
                  accessibilityRole="button"
                  accessibilityLabel={o.label}
                  accessibilityState={{ selected }}
                  onPress={() => chooseEmblem(o.url)}
                  style={[styles.option, selected && styles.optionSelected]}
                >
                  <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    <ClubEmblem coverUrl={o.url} size={52} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <ImagePickerButton kind="club" label="Usar una foto" onPicked={choosePhoto} disabled={working} />
        </Card>
        <Card style={styles.section}>
          <View style={styles.field}>
            <Text style={styles.label}>Nombre del club</Text>
            <TextInput
              accessibilityLabel="Nombre del club"
              style={styles.input}
              value={name}
              onChangeText={setName}
              maxLength={MAX_CLUB_NAME}
              placeholder="Ej. Lectores de Borges"
              placeholderTextColor={Colors.placeholder}
            />
          </View>
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Descripción</Text>
              <Text style={styles.counter}>{`${description.length} / ${MAX_CLUB_DESCRIPTION}`}</Text>
            </View>
            <TextInput
              accessibilityLabel="Descripción"
              style={[styles.input, styles.multiline]}
              value={description}
              onChangeText={setDescription}
              maxLength={MAX_CLUB_DESCRIPTION}
              multiline
              placeholder="¿Qué vais a leer? ¿Cada cuánto os reunís?"
              placeholderTextColor={Colors.placeholder}
            />
          </View>
        </Card>
        {uploadFailed ? (
          <Text style={styles.error}>No se pudo subir la foto. Inténtalo de nuevo.</Text>
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={() => void submit()}
          style={[styles.button, !canSubmit && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>{working ? busyLabel : submitLabel}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: Spacing.xxxl, gap: Spacing.md },
  section: { gap: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  option: { padding: 3, borderRadius: 32, borderWidth: 2, borderColor: 'transparent' },
  optionSelected: { borderColor: Colors.primary },
  field: { gap: Spacing.xs },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textBody },
  counter: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textFaint },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.divider,
    borderRadius: Radius.sm + 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  error: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  button: {
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    backgroundColor: Colors.primary,
    boxShadow: Shadows.raised,
  },
  buttonDisabled: { backgroundColor: Colors.track, boxShadow: 'none' },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
});
