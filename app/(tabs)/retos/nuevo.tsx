import { useState } from 'react';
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
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useCreateChallenge } from '@/api/challenges';
import { ApiError, BANNED_MESSAGE, isBanned } from '@/api/client';
import { useGenres } from '@/api/genres';
import { useUploadImage } from '@/api/uploads';
import { NarraCoin } from '@/components/art/ChallengeArt';
import { Icon } from '@/components/Icon';
import { ImagePickerButton } from '@/components/ImagePickerButton';
import { Screen } from '@/components/Screen';
import { Card, Chip, ScreenHeader } from '@/components/ui';
import type { PickedImage } from '@/lib/imagePicker';
import {
  MAX_CHALLENGE_DESCRIPTION,
  MAX_CHALLENGE_GENRES,
  MAX_CHALLENGE_MONTHS,
  MAX_CHALLENGE_TITLE,
  MIN_CHALLENGE_TITLE,
  USER_CHALLENGE_TYPES,
  userChallengeReward,
  type UserChallengeType,
} from '@/lib/userChallenges';
import { Colors, Fonts, Radius, Shadows, Spacing } from '@/theme';

const TYPES: { value: UserChallengeType; label: string; unit: [string, string] }[] = [
  { value: 'genre_books', label: 'Libros de un género', unit: ['libro', 'libros'] },
  { value: 'genre_variety', label: 'Géneros distintos', unit: ['género', 'géneros'] },
];

const DEFAULT_TARGET = 5;
const MONTHS = Array.from({ length: MAX_CHALLENGE_MONTHS }, (_, i) => i + 1);

/** Creates a public challenge for the «Comunidad» chip of the Retos tab. */
export default function NewChallengeScreen() {
  const genres = useGenres();
  const { create, creating } = useCreateChallenge();
  const { upload, uploading } = useUploadImage();
  // Picked on the device; uploaded when the challenge is created.
  const [image, setImage] = useState<PickedImage | null>(null);
  // Set once uploaded, so trying again does not upload it twice.
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<UserChallengeType>('genre_books');
  const [genreSlugs, setGenreSlugs] = useState<string[]>([]);
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [months, setMonths] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const limits = USER_CHALLENGE_TYPES[type];
  const unit = TYPES.find((t) => t.value === type)!.unit;
  const reward = userChallengeReward(target);
  const working = creating || uploading;
  const canSubmit =
    title.trim().length >= MIN_CHALLENGE_TITLE && (type !== 'genre_books' || genreSlugs.length > 0) && !working;

  const chooseImage = (picked: PickedImage | null) => {
    setImage(picked);
    setImageUrl(null);
  };

  const chooseType = (next: UserChallengeType) => {
    setType(next);
    const { min, max } = USER_CHALLENGE_TYPES[next];
    setTarget((t) => Math.min(Math.max(t, min), max));
  };

  const toggleGenre = (slug: string) =>
    setGenreSlugs((current) =>
      current.includes(slug)
        ? current.filter((g) => g !== slug)
        : current.length < MAX_CHALLENGE_GENRES
          ? [...current, slug]
          : current,
    );

  const submit = async () => {
    setError(null);
    let uploaded = imageUrl;
    if (image && !uploaded) {
      try {
        uploaded = await upload('challenge', image.base64);
        setImageUrl(uploaded);
      } catch (e) {
        setError(isBanned(e) ? BANNED_MESSAGE : 'No se pudo subir la imagen. Inténtalo de nuevo.');
        return;
      }
    }
    try {
      const id = await create({
        title,
        description,
        type,
        targetValue: target,
        genreSlugs: type === 'genre_books' ? genreSlugs : null,
        months,
        ...(uploaded ? { imageUrl: uploaded } : {}),
      });
      router.replace({ pathname: '/retos/[id]', params: { id } });
    } catch (e) {
      setError(
        isBanned(e)
          ? BANNED_MESSAGE
          : e instanceof ApiError && e.status === 429
          ? 'Ya has creado un reto este mes. Podrás crear otro el mes que viene.'
          : 'No se pudo crear el reto. Inténtalo de nuevo.',
      );
    }
  };

  return (
    <Screen scroll={false} header={<ScreenHeader title="Nuevo reto" icon="trophy" />}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.note}>Puedes crear un reto al mes. Será público: cualquiera podrá hacerlo.</Text>

          <Card style={styles.section}>
            <View style={styles.field}>
              <Text style={styles.label}>Título</Text>
              <TextInput
                accessibilityLabel="Título del reto"
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                maxLength={MAX_CHALLENGE_TITLE}
                placeholder="Ej. Un invierno de fantasía"
                placeholderTextColor={Colors.placeholder}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Descripción (opcional)</Text>
              <TextInput
                accessibilityLabel="Descripción del reto"
                style={[styles.input, styles.multiline]}
                value={description}
                onChangeText={setDescription}
                maxLength={MAX_CHALLENGE_DESCRIPTION}
                multiline
                placeholder="Si la dejas vacía, se explica el reto solo"
                placeholderTextColor={Colors.placeholder}
              />
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.label}>Tipo de reto</Text>
            <View style={styles.chips}>
              {TYPES.map((t) => (
                <Chip key={t.value} label={t.label} active={type === t.value} onPress={() => chooseType(t.value)} />
              ))}
            </View>

            {type === 'genre_books' ? (
              <View style={styles.field}>
                <Text style={styles.label}>{`Géneros (hasta ${MAX_CHALLENGE_GENRES})`}</Text>
                {genres.state === 'loading' ? (
                  <ActivityIndicator color={Colors.primary} />
                ) : genres.state === 'error' ? (
                  <Pressable accessibilityRole="button" onPress={genres.reload} hitSlop={8}>
                    <Text style={styles.retry}>No se pudieron cargar los géneros. Reintentar</Text>
                  </Pressable>
                ) : (
                  <View style={styles.chips}>
                    {genres.data.map((g) => (
                      <Chip
                        key={g.slug}
                        label={g.name}
                        tone="soft"
                        active={genreSlugs.includes(g.slug)}
                        onPress={() => toggleGenre(g.slug)}
                      />
                    ))}
                  </View>
                )}
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Objetivo</Text>
              <View style={styles.stepper}>
                <StepButton
                  icon="minus"
                  label="Reducir objetivo"
                  disabled={target <= limits.min}
                  onPress={() => setTarget((t) => Math.max(t - 1, limits.min))}
                />
                <Text style={styles.target}>{`${target} ${target === 1 ? unit[0] : unit[1]}`}</Text>
                <StepButton
                  icon="plus"
                  label="Aumentar objetivo"
                  disabled={target >= limits.max}
                  onPress={() => setTarget((t) => Math.min(t + 1, limits.max))}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Duración</Text>
              <View style={styles.chips}>
                {MONTHS.map((m) => (
                  <Chip key={m} label={m === 1 ? '1 mes' : `${m} meses`} active={months === m} onPress={() => setMonths(m)} />
                ))}
              </View>
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.label}>Imagen (opcional)</Text>
            {image ? (
              <View style={styles.imageRow}>
                <Image
                  source={{ uri: image.uri }}
                  style={styles.image}
                  contentFit="cover"
                  accessible
                  accessibilityLabel="Imagen elegida"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Quitar imagen"
                  onPress={() => chooseImage(null)}
                  disabled={working}
                  hitSlop={8}
                >
                  <Text style={styles.removeImage}>Quitar imagen</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.hint}>Si no eliges una, el reto llevará una ilustración.</Text>
            )}
            <ImagePickerButton
              kind="challenge"
              label={image ? 'Cambiar imagen' : 'Añadir imagen'}
              onPicked={chooseImage}
              disabled={working}
            />
          </Card>

          <View style={styles.reward}>
            <NarraCoin size={30} tier="bronce" />
            <Text style={styles.rewardText}>{`Dará ${reward} ${reward === 1 ? 'Narra' : 'Narras'} a quien lo complete`}</Text>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
            disabled={!canSubmit}
            onPress={submit}
            style={({ pressed }) => [styles.button, !canSubmit && styles.buttonDisabled, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>{working ? 'Creando…' : 'Crear reto'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'plus' | 'minus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={[styles.step, disabled && styles.buttonDisabled]}
    >
      {icon === 'plus' ? (
        <Icon name="plus" size={18} color={Colors.primary} strokeWidth={2.2} />
      ) : (
        <View style={styles.minus} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 20, paddingBottom: 40, gap: Spacing.lg },
  note: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center' },
  section: { gap: Spacing.md },
  field: { gap: Spacing.xs },
  label: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textBody },
  input: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  retry: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.primary },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  step: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minus: { width: 14, height: 2.2, borderRadius: 1, backgroundColor: Colors.primary },
  target: { minWidth: 110, textAlign: 'center', fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.text },
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  image: { width: 88, height: 88, borderRadius: Radius.md, backgroundColor: Colors.chip },
  removeImage: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  hint: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  reward: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  rewardText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.primary },
  error: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.primary, textAlign: 'center' },
  button: {
    alignSelf: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 32,
    paddingVertical: 14,
    boxShadow: Shadows.raised,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, color: Colors.white },
  pressed: { opacity: 0.85 },
});
