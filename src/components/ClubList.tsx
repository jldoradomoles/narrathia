import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useClubs, type Club } from '@/api/clubs';
import { Icon } from '@/components/Icon';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export const memberCountText = (n: number) => (n === 1 ? '1 miembro' : `${n} miembros`);

/** «Mis clubs» and «Descubrir clubs», with a button to create one. `header` goes on top. */
export function ClubList({ header }: { header: ReactNode }) {
  const mine = useClubs(true);
  const others = useClubs(false);
  useRefreshOnFocus(mine.refresh);
  useRefreshOnFocus(others.refresh);

  return (
    <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
      {header}
      <View style={styles.pad}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Mis clubs
        </Text>
        <ClubSection result={mine} empty="Aún no estás en ningún club" />
        <Text accessibilityRole="header" style={[styles.sectionTitle, styles.sectionGap]}>
          Descubrir clubs
        </Text>
        <ClubSection result={others} empty="No hay más clubs por ahora" />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/comunidad/nuevo-club')}
          style={({ pressed }) => [styles.create, pressed && styles.pressed]}
        >
          <Icon name="plus" size={18} color={Colors.white} />
          <Text style={styles.createText}>Crear club</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function ClubSection({ result, empty }: { result: ReturnType<typeof useClubs>; empty: string }) {
  if (result.state === 'loading') return <ActivityIndicator color={Colors.primary} style={styles.status} />;
  if (result.state === 'error') {
    return (
      <View style={styles.status}>
        <Text style={styles.statusText}>No se pudieron cargar los clubs</Text>
        <Pressable accessibilityRole="button" onPress={result.reload} hitSlop={8}>
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }
  if (result.data.items.length === 0) return <Text style={[styles.statusText, styles.status]}>{empty}</Text>;
  return (
    <View style={styles.cards}>
      {result.data.items.map((club) => (
        <ClubCard key={club.id} club={club} />
      ))}
    </View>
  );
}

function ClubCard({ club }: { club: Club }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/comunidad/club/[id]', params: { id: club.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.badge}>
        <Icon name="users" size={22} color={Colors.primary} strokeWidth={1.6} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.name}>{club.name}</Text>
        {club.description ? (
          <Text numberOfLines={2} style={styles.description}>
            {club.description}
          </Text>
        ) : null}
        <Text style={styles.meta}>{memberCountText(club.memberCount)}</Text>
        {club.currentBook ? (
          <Text numberOfLines={1} style={styles.reading}>
            Leyendo: {club.currentBook.title}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  pad: { paddingHorizontal: 20 },
  sectionTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary, marginTop: 8, marginBottom: 12 },
  sectionGap: { marginTop: 24 },
  cards: { gap: 12 },
  card: {
    flexDirection: 'row',
    gap: 14,
    padding: 16,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    boxShadow: Shadows.card,
  },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.chip,
    borderWidth: 1,
    borderColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: 4 },
  name: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.text },
  description: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 19, color: Colors.textBody },
  meta: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textMuted },
  reading: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.primary },
  status: { paddingVertical: 12, alignItems: 'center', gap: 6 },
  statusText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
  retryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  create: {
    marginTop: 28,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 22,
    paddingVertical: 12,
    boxShadow: Shadows.raised,
  },
  createText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  pressed: { opacity: 0.85 },
});
