import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useClub, useEditClub, type ClubChanges } from '@/api/clubs';
import { ClubForm, type ClubFormValues } from '@/components/ClubForm';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';
import { Colors, Fonts } from '@/theme';

/** Edits a club's emblem, name and description (club admins only; the API enforces it). */
export default function EditarClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = useClub(id);
  const { save, saving } = useEditClub(id);
  const [error, setError] = useState<string | null>(null);

  const initial: ClubFormValues | null =
    club.state === 'ready'
      ? { name: club.data.name, description: club.data.description ?? '', coverUrl: club.data.coverUrl }
      : null;

  // Only what changed is sent, so untouched fields (even an old cover the API no longer accepts) stay as they are.
  const submit = async (values: ClubFormValues) => {
    if (!initial) return;
    const changes: ClubChanges = {};
    if (values.name.trim() !== initial.name.trim()) changes.name = values.name;
    if (values.description.trim() !== initial.description.trim()) changes.description = values.description;
    if (values.coverUrl !== initial.coverUrl) changes.coverUrl = values.coverUrl;
    setError(null);
    try {
      await save(changes);
      router.back();
    } catch {
      setError('No se pudieron guardar los cambios. Inténtalo de nuevo.');
    }
  };

  return (
    <Screen scroll={false} header={<ScreenHeader title="Editar club" icon="edit" />}>
      {club.state === 'loading' ? (
        <ActivityIndicator color={Colors.primary} style={styles.status} />
      ) : club.state === 'error' ? (
        <Text style={[styles.status, styles.statusText]}>No se pudo cargar el club</Text>
      ) : (
        <ClubForm
          initial={initial!}
          submitLabel="Guardar cambios"
          busyLabel="Guardando…"
          busy={saving}
          error={error}
          onSubmit={submit}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { marginTop: 48, alignSelf: 'center' },
  statusText: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, textAlign: 'center' },
});
