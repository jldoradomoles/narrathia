import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { BackButton, Chip, CircleButton, Cover, SectionTitle, Stars, Tag } from '@/components/ui';
import { bookById, COMIC_IDS, FEATURED_IDS, POPULAR_GENRES, type SampleBook } from '@/data/sample';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

const featured = FEATURED_IDS.map(bookById).filter((b): b is SampleBook => !!b);
const comics = COMIC_IDS.map(bookById).filter((b): b is SampleBook => !!b);

export default function DescubrirScreen() {
  const [genre, setGenre] = useState(POPULAR_GENRES[0]);
  return (
    <Screen
      header={
        <View style={styles.header}>
          <BackButton />
          <Icon name="search" size={22} color={Colors.primary} strokeWidth={1.7} />
          <Text accessibilityRole="header" style={styles.title}>
            Descubrir
          </Text>
          <CircleButton icon="sliders" label="Filtros" />
        </View>
      }
    >
      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Icon name="search" size={20} color="#C09098" />
          <TextInput
            placeholder="¿Qué quieres leer hoy?"
            placeholderTextColor="#C09098"
            style={styles.searchInput}
            returnKeyType="search"
          />
          <View style={styles.searchDivider} />
          <Icon name="funnel" size={17} color={Colors.primary} />
        </View>
      </View>

      <SectionTitle title="Géneros populares" action="Ver todos" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {POPULAR_GENRES.map((g) => (
          <Chip key={g} label={g} tone="soft" active={g === genre} onPress={() => setGenre(g)} />
        ))}
      </ScrollView>

      <SectionTitle title="Destacados esta semana" action="Más" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hRow, styles.cards]}>
        {featured.map((book) => (
          <Pressable
            key={book.id}
            accessibilityRole="button"
            onPress={() => router.push(`/biblioteca/${book.id}`)}
            style={styles.bookCard}
          >
            <Cover colors={book.cover} height={100} radius={0} iconSize={34} />
            <View style={styles.bookBody}>
              <Text style={styles.bookTitle}>{book.title}</Text>
              <Text style={styles.bookAuthor}>{book.author}</Text>
              {book.rating ? (
                <View style={styles.bookStars}>
                  <Stars value={book.rating} size={11} gap={2} />
                </View>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <SectionTitle title="Novedades en cómics" action="Más" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {comics.map((book) => (
          <Pressable
            key={book.id}
            accessibilityRole="button"
            onPress={() => router.push(`/biblioteca/${book.id}`)}
            style={styles.comicCard}
          >
            <Cover colors={book.cover} width={70} height={92} radius={0} icon="comic" iconSize={28} />
            <View style={styles.comicBody}>
              <Text style={styles.comicTitle}>{book.title}</Text>
              <Text numberOfLines={1} style={styles.comicAuthor}>
                {book.author}
              </Text>
              <View style={styles.comicTag}>
                <Tag label={book.genre} small />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { height: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: Fonts.serifSemiBold, fontSize: 20, color: Colors.primary },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 14 },
  search: {
    height: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    boxShadow: Shadows.card,
  },
  searchInput: { flex: 1, fontFamily: Fonts.sans, fontSize: 15, color: Colors.text, paddingVertical: 0 },
  searchDivider: { width: 1, height: 24, backgroundColor: Colors.divider },
  hRow: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  cards: { gap: 12, paddingBottom: 16 },
  bookCard: {
    width: 130,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    boxShadow: Shadows.card,
  },
  bookBody: { padding: 10 },
  bookTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 11.5, lineHeight: 15, color: Colors.text, marginBottom: 3 },
  bookAuthor: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.textMuted },
  bookStars: { marginTop: 6 },
  comicCard: {
    width: 160,
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    boxShadow: Shadows.card,
  },
  comicBody: { flex: 1, padding: 10 },
  comicTitle: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.text },
  comicAuthor: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.textMuted, marginTop: 2 },
  comicTag: { marginTop: 6 },
});
