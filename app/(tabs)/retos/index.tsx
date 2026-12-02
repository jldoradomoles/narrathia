import { Screen } from '@/components/Screen';
import { ComingSoon, ScreenHeader } from '@/components/ui';

export default function RetosScreen() {
  return (
    <Screen header={<ScreenHeader title="Retos" icon="star" back={false} />} scroll={false}>
      <ComingSoon
        title="Retos de lectura"
        icon="target"
        description="Aquí podrás unirte a retos y ganar insignias por explorar géneros, autores nuevos y clásicos."
      />
    </Screen>
  );
}
