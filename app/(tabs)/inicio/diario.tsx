import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, CircleButton, Cover, ScreenHeader, SectionTitle, Stars } from '@/components/ui';
import { bookById, DIARY } from '@/data/sample';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export default function DiarioScreen() {
  return (
    <Screen
      header={
        <ScreenHeader
          title="Mi diario lector"
          icon="calendar"
          right={<CircleButton icon="plus" label="Nueva entrada" variant="primary" />}
        />
      }
    >
      <View style={styles.pad}>
        <Card style={styles.month}>
          <View style={styles.monthHead}>
            <Text style={styles.monthTitle}>{DIARY.month}</Text>
            <View style={styles.monthNav}>
              <SmallRound icon="chevronLeft" label="Mes anterior" />
              <SmallRound icon="chevronRight" label="Mes siguiente" />
            </View>
          </View>
          <View style={styles.stats}>
            {DIARY.stats.map((s) => (
              <View key={s.label} style={styles.stat}>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      </View>

      <View style={styles.sectionGap}>
        <SectionTitle title="Entradas recientes" action="Ver todas" />
      </View>

      <View style={[styles.pad, styles.entries]}>
        {DIARY.entries.map((entry) => {
          const book = bookById(entry.bookId);
          if (!book) return null;
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              onPress={() => router.push(`/biblioteca/${book.id}`)}
              style={({ pressed }) => [styles.entry, pressed && { opacity: 0.85 }]}
            >
              <Cover colors={book.cover} width={48} height={66} />
              <View style={styles.entryBody}>
                <View style={styles.entryHead}>
                  <View style={styles.flex}>
                    <Text style={styles.entryTitle}>{book.title}</Text>
                    <Text style={styles.entryAuthor}>{book.author}</Text>
                  </View>
                  <Text style={styles.entryWhen}>{entry.when}</Text>
                </View>
                <Text style={styles.entryText}>{entry.text}</Text>
                {entry.rating ? (
                  <View style={styles.entryStars}>
                    <Stars value={entry.rating} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function SmallRound({ icon, label }: { icon: 'chevronLeft' | 'chevronRight'; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.smallRound}>
      <Icon name={icon} size={12} color={Colors.primary} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  flex: { flex: 1 },
  month: { marginTop: 4 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  monthTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 16, color: Colors.text },
  monthNav: { flexDirection: 'row', gap: 6 },
  smallRound: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: Colors.chip, borderRadius: Radius.md, padding: 12, alignItems: 'center' },
  statValue: { fontFamily: Fonts.serifBold, fontSize: 24, color: Colors.primary },
  statLabel: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    lineHeight: 14,
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  sectionGap: { paddingTop: 16 },
  entries: { gap: 10 },
  entry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
    boxShadow: Shadows.card,
  },
  entryBody: { flex: 1, minWidth: 0 },
  entryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  entryTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.text, marginBottom: 2 },
  entryAuthor: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textMuted },
  entryWhen: { fontFamily: Fonts.sans, fontSize: 11, color: '#9B7888' },
  entryText: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 19, color: Colors.textSoft, marginTop: 8 },
  entryStars: { marginTop: 8 },
});
