import { useState } from 'react';
import { router } from 'expo-router';
import { ApiError, BANNED_MESSAGE, isBanned } from '@/api/client';
import { useCreateClub } from '@/api/clubs';
import { ClubForm, type ClubFormValues } from '@/components/ClubForm';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';

const EMPTY: ClubFormValues = { name: '', description: '', coverUrl: null };

export default function NuevoClubScreen() {
  const [error, setError] = useState<string | null>(null);
  const { create, creating } = useCreateClub();

  const submit = async ({ name, description, coverUrl }: ClubFormValues) => {
    setError(null);
    try {
      const club = await create(name, description, coverUrl);
      router.replace({ pathname: '/comunidad/club/[id]', params: { id: club.id } });
    } catch (e) {
      setError(
        isBanned(e)
          ? BANNED_MESSAGE
          : e instanceof ApiError && e.status === 429
          ? 'Has creado demasiados clubes hoy. Vuelve a intentarlo mañana.'
          : 'No se pudo crear el club. Inténtalo de nuevo.',
      );
    }
  };

  return (
    <Screen scroll={false} header={<ScreenHeader title="Nuevo club" icon="users" />}>
      <ClubForm
        initial={EMPTY}
        submitLabel="Crear club"
        busyLabel="Creando…"
        busy={creating}
        error={error}
        onSubmit={submit}
      />
    </Screen>
  );
}
