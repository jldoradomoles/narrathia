import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { AdminGate, AdminMenuRow, adminStyles } from '@/components/admin';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui';

/** Admin panel menu (only for users.role = 'admin'). */
export default function AdminPanelScreen() {
  return (
    <Screen scroll={false} header={<ScreenHeader title="Panel de administración" />}>
      <AdminGate>
        <ScrollView contentContainerStyle={adminStyles.content}>
          <AdminMenuRow
            icon="chat"
            title="Mensajes y comentarios"
            subtitle="Borra lo publicado en el foro y en los clubs"
            onPress={() => router.push('/perfil/admin/contenido')}
          />
          <AdminMenuRow
            icon="target"
            title="Retos de la comunidad"
            subtitle="Borra los retos creados por los lectores"
            onPress={() => router.push('/perfil/admin/retos')}
          />
          <AdminMenuRow
            icon="users"
            title="Usuarios"
            subtitle="Busca lectores y banéalos en modo solo lectura"
            onPress={() => router.push('/perfil/admin/usuarios')}
          />
          <AdminMenuRow
            icon="book"
            title="Libros"
            subtitle="Completa y corrige los libros del catálogo"
            onPress={() => router.push('/perfil/admin/libros')}
          />
          <AdminMenuRow
            icon="fileText"
            title="Historial"
            subtitle="Lo que han hecho los administradores"
            onPress={() => router.push('/perfil/admin/historial')}
          />
        </ScrollView>
      </AdminGate>
    </Screen>
  );
}
