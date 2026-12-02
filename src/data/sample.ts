// Demo content copied from the design until the catalog and database exist.
import type { ReadingStatus } from '@/types';

export type Gradient = readonly [string, string, ...string[]];

export type SampleBook = {
  id: string;
  title: string;
  author: string;
  genre: string;
  cover: Gradient;
  rating?: number;
  reviewCount?: number;
  synopsis?: string;
  status?: ReadingStatus;
  pageCount?: number;
  currentPage?: number;
  startedOn?: string;
  comic?: boolean;
};

export const BOOKS: SampleBook[] = [
  {
    id: 'la-sombra-del-viento',
    title: 'La sombra del viento',
    author: 'Carlos Ruiz Zafón',
    genre: 'Misterio',
    cover: ['#8B1838', '#C04070', '#E87898'],
    rating: 4,
    reviewCount: 1248,
    synopsis:
      'Barcelona, 1945. Un joven llamado Daniel descubre un libro misterioso en el Cementerio de los Libros Olvidados. Una novela sobre libros perdidos, amor y los secretos que guarda la ciudad.',
    status: 'reading',
    pageCount: 544,
    currentPage: 335,
    startedOn: '2 nov',
  },
  {
    id: 'cien-anos-de-soledad',
    title: 'Cien años de soledad',
    author: 'Gabriel García Márquez',
    genre: 'Realismo mágico',
    cover: ['#4A6090', '#8AACDC'],
    rating: 5,
    status: 'finished',
  },
  {
    id: 'ficciones',
    title: 'Ficciones',
    author: 'Jorge Luis Borges',
    genre: 'Relatos',
    cover: ['#406040', '#80A860'],
    status: 'finished',
  },
  {
    id: 'la-casa-de-los-espiritus',
    title: 'La casa de los espíritus',
    author: 'Isabel Allende',
    genre: 'Novela',
    cover: ['#8B1838', '#C04070', '#E890B8'],
    rating: 5,
    status: 'want',
  },
  {
    id: 'el-nombre-del-viento',
    title: 'El nombre del viento',
    author: 'Patrick Rothfuss',
    genre: 'Fantasía',
    cover: ['#1A3058', '#3A6090', '#7AAAD0'],
    rating: 4,
  },
  {
    id: 'el-alquimista',
    title: 'El alquimista',
    author: 'Paulo Coelho',
    genre: 'Novela',
    cover: ['#306040', '#58A060', '#90C870'],
    rating: 4,
  },
  {
    id: 'mafalda',
    title: 'Mafalda',
    author: 'Quino',
    genre: 'Clásico',
    cover: ['#4A1838', '#8A3060'],
    comic: true,
  },
  {
    id: 'maus',
    title: 'Maus',
    author: 'Art Spiegelman',
    genre: 'Drama',
    cover: ['#182840', '#3A6090'],
    comic: true,
  },
];

export const bookById = (id: string) => BOOKS.find((b) => b.id === id);

export const FEATURED_IDS = ['la-casa-de-los-espiritus', 'el-nombre-del-viento', 'el-alquimista'];
export const COMIC_IDS = ['mafalda', 'maus'];

export const DIARY = {
  month: 'Noviembre 2026',
  stats: [
    { value: '3', label: 'libros\nleídos' },
    { value: '842', label: 'páginas\nleídas' },
    { value: '12', label: 'días\nseguidos' },
  ],
  entries: [
    {
      id: 'e1',
      bookId: 'la-sombra-del-viento',
      when: 'hace 2 h',
      text: 'La atmósfera de la Barcelona de posguerra está impecablemente recreada. Cada página me atrapa más...',
      rating: 4,
    },
    {
      id: 'e2',
      bookId: 'cien-anos-de-soledad',
      when: 'ayer',
      text: 'Macondo me transporta. El realismo mágico de García Márquez no tiene igual. ¡Terminado!',
      rating: 5,
    },
    {
      id: 'e3',
      bookId: 'ficciones',
      when: '5 nov',
      text: 'Laberintos mentales extraordinarios. Borges juega con la realidad de una forma única e irrepetible.',
    },
  ],
};

export const POPULAR_GENRES = ['Misterio', 'Romántica', 'Sci-fi', 'Poesía'];

export const PROFILE = {
  name: 'Lourdes',
  handle: '@LourdesLectora',
  bio: 'Viajo, aprendo y siento\na través de los libros',
  level: 'Exploradora',
  levelStars: 2,
  booksRead: 42,
  toRead: 20,
  favourites: [
    { title: 'Orgullo y\nprejuicio', author: 'J. Austen', art: 'pride' as const },
    { title: 'El\nprincipito', author: 'A. de Saint-Exupéry', art: 'prince' as const },
    { title: 'Cien años\nde soledad', author: 'G. García Márquez', art: 'macondo' as const },
  ],
};
