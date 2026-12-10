import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, CircleButton, ScreenHeader, Stars, Tag } from '@/components/ui';
import { bookById } from '@/data/sample';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = bookById(id);

  const header = (
    <ScreenHeader
      title="Detalle del libro"
      centered
      right={book ? <CircleButton icon="bookmark" label="Guardar en biblioteca" /> : undefined}
    />
  );

  if (!book) {
    return (
      <Screen header={header} scroll={false}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>No encontramos este libro</Text>
          <Text style={styles.missingText}>Puede que se haya eliminado de tu biblioteca.</Text>
        </View>
      </Screen>
    );
  }

  const progress =
    book.pageCount && book.currentPage ? Math.round((book.currentPage / book.pageCount) * 100) : undefined;

  return (
    <Screen header={header}>
      <View style={styles.pad}>
        <LinearGradient colors={book.cover} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 342 200" preserveAspectRatio="xMidYMid slice">
            <Circle cx="80" cy="60" r="50" fill="white" opacity={0.06} />
            <Circle cx="280" cy="150" r="70" fill="white" opacity={0.05} />
            <Path d="M50,200 C100,140 180,120 342,100 L342,200 Z" fill="white" opacity={0.05} />
          </Svg>
          <Icon name={book.comic ? 'comic' : 'book'} size={48} color={Colors.white} strokeWidth={1.4} />
          <Text style={styles.coverTitle}>{book.title}</Text>
          <Text style={styles.coverAuthor}>{book.author}</Text>
        </LinearGradient>

        <View style={styles.meta}>
          <View style={styles.rating}>
            {book.rating ? (
              <>
                <Stars value={book.rating} size={16} />
                <Text style={styles.ratingText}>
                  {book.rating.toFixed(1)}
                  {book.reviewCount ? ` · ${book.reviewCount} reseñas` : ''}
                </Text>
              </>
            ) : (
              <Text style={styles.ratingText}>Sin valoraciones todavía</Text>
            )}
          </View>
          <Tag label={book.genre} />
        </View>

        {book.synopsis ? (
          <Card style={styles.block}>
            <Text style={styles.synopsis}>{book.synopsis}</Text>
          </Card>
        ) : null}

        {progress !== undefined ? (
          <Card style={styles.blockTight}>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>Progreso de lectura</Text>
              <Text style={styles.progressValue}>{progress}%</Text>
            </View>
            <View
              style={styles.track}
              accessible
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progress }}
            >
              <View style={[styles.fill, { width: `${progress}%` }]} />
            </View>
            <View style={styles.progressFoot}>
              <Text style={styles.progressSmall}>
                Página {book.currentPage} de {book.pageCount}
              </Text>
              {book.startedOn ? <Text style={styles.progressSmall}>Iniciado el {book.startedOn}</Text> : null}
            </View>
          </Card>
        ) : null}

        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.9 }]}>
            <Icon name="edit" size={17} color={Colors.white} />
            <Text style={styles.primaryText}>{book.status === 'reading' ? 'Continuar leyendo' : 'Empezar a leer'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Añadir nota" style={styles.note}>
            <Icon name="fileText" size={18} color={Colors.primary} />
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 24, paddingTop: 8 },
  cover: {
    height: 200,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 24,
    boxShadow: Shadows.card,
  },
  coverTitle: {
    fontFamily: Fonts.serifBold,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.white,
    textAlign: 'center',
    marginTop: 6,
  },
  coverAuthor: { fontFamily: Fonts.sans, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  meta: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  ratingText: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted, marginLeft: 4 },
  block: { marginTop: 14 },
  blockTight: { marginTop: 12 },
  synopsis: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 21, color: Colors.textBody },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  progressLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.text },
  progressValue: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.primary },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: Colors.primary },
  progressFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  progressSmall: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.textFaint },
  actions: { marginTop: 14, flexDirection: 'row', gap: 12 },
  primary: {
    flex: 1,
    height: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: Shadows.raised,
  },
  primaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  note: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.chip,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: Shadows.card,
  },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 8 },
  missingTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary, textAlign: 'center' },
  missingText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textMuted, textAlign: 'center' },
});
