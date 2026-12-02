import { Screen } from '@/components/Screen';
import { ComingSoon, ScreenHeader } from '@/components/ui';

export default function ComunidadScreen() {
  return (
    <Screen header={<ScreenHeader title="Comunidad" icon="users" back={false} />} scroll={false}>
      <ComingSoon
        title="Comunidad lectora"
        icon="users"
        description="Aquí podrás seguir a otros lectores, compartir lecturas y unirte a clubes de lectura."
      />
    </Screen>
  );
}
