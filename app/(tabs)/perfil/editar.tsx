import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useAuth } from '@clerk/expo';
import { router, usePreventRemove } from 'expo-router';
import { ApiError } from '@/api/client';
import { useGenres } from '@/api/genres';
import { useMe, useUpdateMe, type Me, type UpdateMe } from '@/api/me';
import { useUploadImage } from '@/api/uploads';
import { ImagePickerButton } from '@/components/ImagePickerButton';
import { Screen } from '@/components/Screen';
import { Card, Chip, ScreenHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import type { PickedImage } from '@/lib/imagePicker';
import { DEFAULT_AVATAR_KEY, PRESET_AVATARS, isRemoteAvatar, presetAvatarUrl, presetKeyOf } from '@/lib/avatars';
import { USERNAME_FORMAT_ERROR, isValidUsername } from '@/lib/username';
import { Colors, Fonts, Radius, Shadows, Spacing } from '@/theme';

const NAME_MAX = 40;
const BIO_MAX = 160;
const GENRES_MIN = 4;
const GENRES_MAX = 8;

export default function EditarPerfilScreen() {
  const me = useMe();

  let body: ReactNode;
  if (me.state === 'loading') {
    body = <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando tu perfil" />;
  } else if (me.state === 'error') {
    body = (
      <View style={styles.status}>
        <Text style={styles.statusText}>No se pudo cargar tu perfil</Text>
        <Pressable
          accessibilityRole="button"
          onPress={me.reload}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else {
    body = <EditForm me={me.data} />;
  }

  return (
    <Screen scroll={false} header={<ScreenHeader title="Editar perfil" icon="edit" />}>
      {body}
    </Screen>
  );
}

/** The avatar the gallery marks for a stored avatar_url (none for a remote photo). */
function initialAvatarKey(avatarUrl: string | null): string | null {
  if (isRemoteAvatar(avatarUrl)) return null;
  return presetKeyOf(avatarUrl) ?? DEFAULT_AVATAR_KEY;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function EditForm({ me }: { me: Me }) {
  const genres = useGenres();
  const { save, saving: savingProfile } = useUpdateMe();
  const { upload, uploading } = useUploadImage();
  const saving = savingProfile || uploading;
  const { signOut } = useAuth();

  const initialAvatar = initialAvatarKey(me.avatarUrl);
  const initialGenres = me.favoriteGenres.map((g) => g.slug).sort();

  const [avatarKey, setAvatarKey] = useState(initialAvatar);
  // The user's own photo: the saved one (only `uri`) or one just picked (with `base64`, not uploaded yet).
  const [photo, setPhoto] = useState<{ uri: string; base64?: string } | null>(
    isRemoteAvatar(me.avatarUrl) ? { uri: me.avatarUrl! } : null,
  );
  const [photoSelected, setPhotoSelected] = useState(isRemoteAvatar(me.avatarUrl));
  const [uploadFailed, setUploadFailed] = useState(false);
  const [displayName, setDisplayName] = useState(me.displayName);
  const [username, setUsername] = useState(me.username);
  const [bio, setBio] = useState(me.bio ?? '');
  const [genreSlugs, setGenreSlugs] = useState<string[]>(initialGenres);
  const [usernameTaken, setUsernameTaken] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Set once the user has chosen to leave (saved, discarded or signed out): no more questions.
  const [leaving, setLeaving] = useState(false);

  // Only the fields that differ from the stored profile are sent.
  const changes: UpdateMe = {};
  // A photo just picked is uploaded on save, and its URL goes in avatarUrl then.
  const photoToUpload = photoSelected && photo?.base64 ? photo.base64 : null;
  if (!photoSelected && avatarKey !== initialAvatar && avatarKey) changes.avatarUrl = presetAvatarUrl(avatarKey);
  if (displayName.trim() !== me.displayName) changes.displayName = displayName.trim();
  if (username !== me.username) changes.username = username;
  if ((bio.trim() || null) !== me.bio) changes.bio = bio.trim() || null;
  if (!sameList(genreSlugs, initialGenres)) changes.genreSlugs = genreSlugs;

  const nameValid = displayName.trim().length >= 1 && displayName.trim().length <= NAME_MAX;
  const usernameValid = isValidUsername(username);
  const genresValid = genreSlugs.length === 0 || (genreSlugs.length >= GENRES_MIN && genreSlugs.length <= GENRES_MAX);
  const hasChanges = Object.keys(changes).length > 0 || photoToUpload !== null;
  const canSave = hasChanges && nameValid && usernameValid && bio.length <= BIO_MAX && genresValid && !saving;

  const choosePreset = (key: string) => {
    setAvatarKey(key);
    setPhotoSelected(false);
  };

  const choosePhoto = (image: PickedImage) => {
    setPhoto(image);
    setPhotoSelected(true);
    setAvatarKey(null);
    setUploadFailed(false);
  };

  const toggleGenre = (slug: string) =>
    setGenreSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug].sort(),
    );

  const disablePrevention = usePreventRemove(hasChanges && !leaving, async ({ repeat }) => {
    const discard = await confirmAction({
      title: '¿Descartar los cambios?',
      confirmText: 'Descartar',
      cancelText: 'Seguir editando',
    });
    if (discard) {
      setLeaving(true);
      repeat();
    }
  });

  /** Leaves the editor on purpose, without the unsaved-changes question. */
  const leave = (go: () => void) => {
    setLeaving(true);
    disablePrevention();
    go();
  };

  const confirmSignOut = async () => {
    const confirmed = await confirmAction({
      title: '¿Cerrar sesión?',
      confirmText: 'Cerrar sesión',
      cancelText: 'Cancelar',
    });
    if (!confirmed) return;
    await signOut();
    leave(() => router.replace('/(auth)/sign-in'));
  };

  const handleSave = async () => {
    setSaveFailed(false);
    setUploadFailed(false);
    setUsernameTaken(false);
    const body = { ...changes };
    if (photoToUpload) {
      try {
        body.avatarUrl = await upload('avatar', photoToUpload);
        // Uploaded: a second save must not upload it again.
        setPhoto({ uri: body.avatarUrl });
      } catch {
        setUploadFailed(true);
        return;
      }
    }
    try {
      await save(body);
      // Back to the profile, also when the editor was opened directly.
      leave(() => router.dismissTo('/perfil'));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setUsernameTaken(true);
      else setSaveFailed(true);
    }
  };

  const usernameError = usernameTaken
    ? 'Ese nombre de usuario ya está cogido'
    : !usernameValid
      ? USERNAME_FORMAT_ERROR
      : null;

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Avatar</Text>
          <View style={styles.avatarGrid}>
            {photo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mi foto"
                accessibilityState={{ selected: photoSelected }}
                onPress={() => setPhotoSelected(true)}
                style={[styles.avatarOption, photoSelected && styles.avatarSelected]}
              >
                <Image source={{ uri: photo.uri }} style={styles.avatarImage} contentFit="cover" />
              </Pressable>
            ) : null}
            {PRESET_AVATARS.map((a, i) => {
              const selected = !photoSelected && a.key === avatarKey;
              return (
                <Pressable
                  key={a.key}
                  accessibilityRole="button"
                  accessibilityLabel={`Avatar ${i + 1}`}
                  accessibilityState={{ selected }}
                  onPress={() => choosePreset(a.key)}
                  style={[styles.avatarOption, selected && styles.avatarSelected]}
                >
                  <Image source={a.source} style={styles.avatarImage} contentFit="cover" />
                </Pressable>
              );
            })}
          </View>
          <ImagePickerButton kind="avatar" label="Usar una foto mía" onPicked={choosePhoto} disabled={saving} />
        </Card>

        <Card style={styles.section}>
          <Field label="Nombre" error={nameValid ? null : `Escribe un nombre de hasta ${NAME_MAX} caracteres`}>
            <TextInput
              style={[styles.input, !nameValid && styles.inputError]}
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={NAME_MAX + 10}
              autoCapitalize="words"
              autoComplete="name"
              placeholder="Ej. María García"
              placeholderTextColor={Colors.placeholder}
            />
          </Field>

          <Field label="Nombre de usuario" error={usernameError}>
            <View style={[styles.input, styles.usernameRow, usernameError && styles.inputError]}>
              <Text style={styles.at}>@</Text>
              <TextInput
                style={styles.usernameInput}
                value={username}
                onChangeText={(v) => {
                  setUsername(v.toLowerCase());
                  setUsernameTaken(false);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={30}
                placeholder="mariagarcia"
                placeholderTextColor={Colors.placeholder}
              />
            </View>
          </Field>

          <Field label="Frase" counter={`${bio.length} / ${BIO_MAX}`}>
            <TextInput
              style={[styles.input, styles.bioInput]}
              value={bio}
              onChangeText={setBio}
              maxLength={BIO_MAX}
              multiline
              placeholder="Añade aquí tu frase favorita"
              placeholderTextColor={Colors.placeholder}
            />
          </Field>
        </Card>

        <Card style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionTitle}>Gustos literarios</Text>
            <Text style={styles.counter}>{`${genreSlugs.length} / ${GENRES_MAX}`}</Text>
          </View>
          <Text style={[styles.hint, !genresValid && styles.errorText]}>Elige entre 4 y 8, o ninguno</Text>
          {genres.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} accessibilityLabel="Cargando los géneros" />
          ) : genres.state === 'error' ? (
            <View style={styles.genresError}>
              <Text style={styles.statusText}>No se pudieron cargar los géneros</Text>
              <Pressable accessibilityRole="button" onPress={genres.reload} hitSlop={8}>
                <Text style={styles.link}>Reintentar</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.chips}>
              {genres.data.map((g) => {
                const active = genreSlugs.includes(g.slug);
                return (
                  <Chip
                    key={g.slug}
                    label={g.name}
                    active={active}
                    disabled={!active && genreSlugs.length >= GENRES_MAX}
                    onPress={() => toggleGenre(g.slug)}
                  />
                );
              })}
            </View>
          )}
        </Card>

        {uploadFailed ? <Text style={[styles.errorText, styles.saveError]}>No se pudo subir la foto</Text> : null}
        {saveFailed ? <Text style={[styles.errorText, styles.saveError]}>No se pudieron guardar los cambios</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Guardar"
          accessibilityState={{ disabled: !canSave, busy: saving }}
          disabled={!canSave}
          onPress={handleSave}
          style={({ pressed }) => [styles.saveButton, !canSave && styles.saveDisabled, pressed && styles.pressed]}
        >
          {saving ? <ActivityIndicator color={Colors.white} size="small" /> : <Text style={styles.saveText}>Guardar</Text>}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => void confirmSignOut()}
          style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}
        >
          <Text style={styles.signOutText}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  error,
  counter,
  children,
}: {
  label: string;
  error?: string | null;
  counter?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {counter ? <Text style={styles.counter}>{counter}</Text> : null}
      </View>
      {children}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: Spacing.xxxl, gap: Spacing.md },
  status: { marginTop: 40, alignItems: 'center', gap: 12 },
  statusText: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  section: { gap: Spacing.md },
  sectionTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 17, color: Colors.text },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  avatarOption: { width: 58, height: 58, borderRadius: 29, padding: 2, borderWidth: 2, borderColor: 'transparent' },
  avatarSelected: { borderColor: Colors.primary },
  avatarImage: { width: '100%', height: '100%', borderRadius: 27 },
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
  inputError: { borderColor: Colors.primary },
  usernameRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 },
  at: { fontFamily: Fonts.sansMedium, fontSize: 15, color: Colors.textMuted },
  usernameInput: { flex: 1, paddingVertical: Spacing.md, paddingLeft: 2, fontFamily: Fonts.sans, fontSize: 15, color: Colors.text },
  bioInput: { minHeight: 84, textAlignVertical: 'top' },
  hint: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textFaint, marginTop: -Spacing.sm },
  errorText: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genresError: { alignItems: 'center', gap: 6 },
  link: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  saveError: { textAlign: 'center' },
  saveButton: {
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    backgroundColor: Colors.primary,
    boxShadow: Shadows.raised,
  },
  saveDisabled: { backgroundColor: Colors.track, boxShadow: 'none' },
  saveText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  signOutButton: {
    marginTop: Spacing.lg,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  signOutText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.primary },
  secondaryButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  secondaryButtonText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  pressed: { opacity: 0.75 },
});
