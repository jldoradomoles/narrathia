import { Screen } from '@/components/Screen';
import { ComingSoon, ScreenHeader } from '@/components/ui';

export default function GlosarioScreen() {
  return (
    <Screen header={<ScreenHeader title="Glosario de Narrathia" icon="book" />}>
      <ComingSoon
        title="Las palabras de Narrathia"
        icon="book"
        description="Aquí encontrarás el significado de los términos que usamos en la app."
      />
    </Screen>
  );
}
