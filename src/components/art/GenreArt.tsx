import { Image, type ImageSource } from 'expo-image';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Colors } from '@/theme';

/** The category icons (references/iconos/categorias), by genre slug of the catalogue. */
export const GENRE_IMAGES: Record<string, ImageSource> = {
  autobiografia: require('../../../assets/images/genres/autobiografia.webp'),
  aventuras: require('../../../assets/images/genres/aventuras.webp'),
  biografia: require('../../../assets/images/genres/biografia.webp'),
  'ciencia-ficcion': require('../../../assets/images/genres/ciencia-ficcion.webp'),
  ciencia: require('../../../assets/images/genres/ciencia.webp'),
  clasicos: require('../../../assets/images/genres/clasicos.webp'),
  comic: require('../../../assets/images/genres/comic.webp'),
  contemporanea: require('../../../assets/images/genres/contemporanea.webp'),
  cuento: require('../../../assets/images/genres/cuento.webp'),
  'desarrollo-personal': require('../../../assets/images/genres/desarrollo-personal.webp'),
  distopia: require('../../../assets/images/genres/distopia.webp'),
  drama: require('../../../assets/images/genres/drama.webp'),
  ensayo: require('../../../assets/images/genres/ensayo.webp'),
  fantasia: require('../../../assets/images/genres/fantasia.webp'),
  filosofia: require('../../../assets/images/genres/filosofia.webp'),
  gastronomia: require('../../../assets/images/genres/gastronomia.webp'),
  historia: require('../../../assets/images/genres/historia.webp'),
  humor: require('../../../assets/images/genres/humor.webp'),
  infantil: require('../../../assets/images/genres/infantil.webp'),
  juvenil: require('../../../assets/images/genres/juvenil.webp'),
  manga: require('../../../assets/images/genres/manga.webp'),
  manhwa: require('../../../assets/images/genres/manhwa.webp'),
  misterio: require('../../../assets/images/genres/misterio.webp'),
  naturaleza: require('../../../assets/images/genres/naturaleza.webp'),
  'novela-grafica': require('../../../assets/images/genres/novela-grafica.webp'),
  'novela-historica': require('../../../assets/images/genres/novela-historica.webp'),
  'novela-negra': require('../../../assets/images/genres/novela-negra.webp'),
  poesia: require('../../../assets/images/genres/poesia.webp'),
  psicologia: require('../../../assets/images/genres/psicologia.webp'),
  'realismo-magico': require('../../../assets/images/genres/realismo-magico.webp'),
  romantica: require('../../../assets/images/genres/romantica.webp'),
  teatro: require('../../../assets/images/genres/teatro.webp'),
  terror: require('../../../assets/images/genres/terror.webp'),
  thriller: require('../../../assets/images/genres/thriller.webp'),
  viajes: require('../../../assets/images/genres/viajes.webp'),
};

/** The whole (square) icon of a genre, as wide as its container; a genre without icon shows a book. */
export function GenreArt({ genre }: { genre: string }) {
  const image = GENRE_IMAGES[genre];
  if (!image) {
    return (
      <View
        testID="genre-art-fallback"
        style={{ width: '100%', aspectRatio: 1, backgroundColor: Colors.chip, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="book" size={40} color={Colors.primary} />
      </View>
    );
  }
  return (
    <Image
      testID={`genre-art-${genre}`}
      source={image}
      style={{ width: '100%', aspectRatio: 1 }}
      contentFit="contain"
      accessible={false}
    />
  );
}
