import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton, Chip, QuoteMark } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { searchGlossary, type GlossaryEntry } from '@/lib/glossary';
import { useGlossary } from '@/store/glossary';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The reader's own vocabulary, kept on this phone: search it, mark favourites, add and delete words. */
export default function GlosarioScreen() {
  const { status, entries, toggleFavorite, remove, reload } = useGlossary();
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = useMemo(() => searchGlossary(entries, query, favoritesOnly), [entries, query, favoritesOnly]);

  const toggle = async (id: string) => setFailed(!(await toggleFavorite(id)));

  const askRemove = async ({ id, word }: GlossaryEntry) => {
    const ok = await confirmAction({
      title: `¿Borrar «${word}» de tu glosario?`,
      confirmText: 'Borrar',
      cancelText: 'Cancelar',
    });
    if (ok) setFailed(!(await remove(id)));
  };

  const intro = (
    <View style={styles.intro}>
      <View style={styles.hero}>
        <Image
          source={require('../../../assets/images/home/glosario.webp')}
          style={styles.art}
          contentFit="contain"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View style={styles.heroLine} />
        <View style={styles.heroText}>
          <Text accessibilityRole="header" style={styles.title}>
            Glosario de Narrathia
          </Text>
          <View style={styles.underline} />
          <Text style={styles.motto}>Aquí viven tus palabras. Guárdalas, explícalas y hazlas tuyas</Text>
        </View>
      </View>
      <View style={styles.search}>
        <Icon name="search" size={18} color={Colors.primary} />
        <TextInput
          accessibilityLabel="Buscar una palabra"
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar una palabra..."
          placeholderTextColor={Colors.placeholder}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Añadir palabra"
        onPress={() => router.push('/inicio/nueva-palabra')}
        style={({ pressed }) => [styles.add, pressed && styles.pressed]}
      >
        <Icon name="plus" size={18} color={Colors.white} strokeWidth={2.2} />
        <Text style={styles.addText}>Añadir palabra</Text>
      </Pressable>
      {entries.length ? (
        <View style={styles.filters}>
          <Chip label="Todas" active={!favoritesOnly} onPress={() => setFavoritesOnly(false)} />
          <Chip label="Favoritas" active={favoritesOnly} onPress={() => setFavoritesOnly(true)} />
        </View>
      ) : null}
      {failed ? <Text style={styles.message}>No se pudo guardar el cambio. Inténtalo de nuevo.</Text> : null}
    </View>
  );

  const empty =
    status === 'loading' ? (
      <ActivityIndicator color={Colors.primary} style={styles.loading} />
    ) : status === 'error' ? (
      <View style={styles.failed}>
        <Text style={styles.message}>No se pudo cargar tu glosario</Text>
        <Pressable accessibilityRole="button" onPress={reload} hitSlop={8}>
          <Text style={styles.retry}>Reintentar</Text>
        </Pressable>
      </View>
    ) : (
      <Text style={styles.message}>
        {!entries.length
          ? 'Aún no has guardado ninguna palabra.'
          : query.trim()
            ? 'No hay ninguna palabra que coincida.'
            : 'Aún no tienes palabras favoritas.'}
      </Text>
    );

  const header = (
    <View style={styles.header}>
      <BackButton />
      <Image
        source={require('../../../assets/images/logo-wordmark.webp')}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Narrathia"
      />
      <View style={styles.headerSpacer} />
    </View>
  );

  return (
    <Screen scroll={false} header={header}>
      <FlatList
        data={shown}
        keyExtractor={(e) => e.id}
        renderItem={({ item, index }) => (
          <WordCard
            entry={item}
            color={index % 2 ? Colors.blue : Colors.primary}
            onToggle={() => void toggle(item.id)}
            onRemove={() => void askRemove(item)}
          />
        )}
        ListHeaderComponent={intro}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

function WordCard({
  entry,
  color,
  onToggle,
  onRemove,
}: {
  entry: GlossaryEntry;
  color: string;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { word, category, meaning, example, synonyms, favorite } = entry;
  return (
    <View style={[styles.card, { borderLeftColor: color }]}>
      <View style={styles.cardHead}>
        <View style={styles.wordRow}>
          <Text testID="glossary-word" style={styles.word}>
            {word}
          </Text>
          {category ? (
            <View style={styles.category}>
              <Text style={[styles.categoryText, { color }]}>{category}</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? `Quitar ${word} de favoritas` : `Marcar ${word} como favorita`}
          accessibilityState={{ selected: favorite }}
          onPress={onToggle}
          hitSlop={7}
        >
          <Icon name="star" size={21} color={favorite ? Colors.gold : Colors.primary} strokeWidth={1.6} filled={favorite} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Borrar ${word}`} onPress={onRemove} hitSlop={7}>
          <Icon name="more" size={21} color={Colors.primary} />
        </Pressable>
      </View>
      <View style={styles.line}>
        <View style={styles.lineIcon}>
          <Icon name="book" size={15} color={Colors.primary} />
        </View>
        <Text style={styles.body}>
          <Text style={styles.label}>Significado: </Text>
          {meaning}
        </Text>
      </View>
      {example ? (
        <View style={styles.line}>
          <View style={styles.lineIcon}>
            <QuoteMark size={13} />
          </View>
          <Text style={styles.body}>
            <Text style={styles.label}>Ejemplo: </Text>
            <Text style={styles.example}>{example}</Text>
          </Text>
        </View>
      ) : null}
      {synonyms.length ? (
        <View style={styles.synonyms}>
          <Icon name="tag" size={15} color={Colors.gold} />
          <Text style={styles.body}>
            <Text style={styles.label}>Sinónimos: </Text>
            {synonyms.join(', ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: { width: 36 },
  logo: { width: 150, height: 48 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  intro: { gap: 14, paddingTop: 4 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  art: { width: 136, height: 136 },
  heroLine: { width: 1, height: 104, backgroundColor: Colors.chipBorderStrong },
  heroText: { flex: 1 },
  title: { fontFamily: Fonts.title, fontSize: 25, lineHeight: 31, color: Colors.primary },
  underline: { height: 2, width: 96, borderRadius: 1, backgroundColor: Colors.gold, marginTop: 6, marginBottom: 8 },
  motto: { fontFamily: Fonts.sansItalic, fontSize: 13.5, lineHeight: 20, color: Colors.textBody },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    backgroundColor: Colors.card,
    boxShadow: Shadows.card,
  },
  searchInput: { flex: 1, paddingVertical: 0, fontFamily: Fonts.sans, fontSize: 14, color: Colors.text },
  add: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    boxShadow: Shadows.raised,
  },
  addText: { fontFamily: Fonts.serifSemiBold, fontSize: 16, color: Colors.white },
  pressed: { opacity: 0.85 },
  filters: { flexDirection: 'row', gap: 8 },
  loading: { paddingVertical: 28 },
  failed: { alignItems: 'center', gap: 8 },
  message: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  retry: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  card: {
    gap: 7,
    padding: 14,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 5,
    boxShadow: Shadows.card,
  },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  wordRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4 },
  word: { fontFamily: Fonts.serifBold, fontSize: 20, color: Colors.primary, flexShrink: 1 },
  category: { backgroundColor: Colors.chip, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  categoryText: { fontFamily: Fonts.sansMedium, fontSize: 11 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  lineIcon: { width: 16, height: 19, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.text },
  label: { fontFamily: Fonts.sansSemiBold },
  example: { fontFamily: Fonts.sansItalic },
  synonyms: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.chip,
  },
});
