import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ApiError } from '@/api/client';
import { MAX_CLUB_DESCRIPTION, MAX_CLUB_NAME, useCreateClub } from '@/api/clubs';
import { Screen } from '@/components/Screen';
import { Card, ScreenHeader } from '@/components/ui';
import { Colors, Fonts, Radius, Shadows, Spacing } from '@/theme';

export default function NuevoClubScreen() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { create, creating } = useCreateClub();
  const canCreate = name.trim().length > 0 && !creating;

  const submit = async () => {
    if (!canCreate) return;
    setError(null);
    try {
      const club = await create(name, description);
      router.replace({ pathname: '/comunidad/club/[id]', params: { id: club.id } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 429
          ? 'Has creado demasiados clubs hoy. Vuelve a intentarlo mañana.'
          : 'No se pudo crear el club. Inténtalo de nuevo.',
      );
    }
  };

  return (
    <Screen scroll={false} header={<ScreenHeader title="Nuevo club" icon="users" />}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Crear club"
            accessibilityState={{ disabled: !canCreate }}
            disabled={!canCreate}
            onPress={submit}
            style={[styles.button, !canCreate && styles.buttonDisabled]}
          >
            <Text style={styles.buttonText}>{creating ? 'Creando…' : 'Crear club'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: Spacing.xxxl, gap: Spacing.md },
  section: { gap: Spacing.md },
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
