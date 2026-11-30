import { useBooksStore } from '../books';
import { useDiaryStore } from '../diary';

describe('Books store', () => {
  it('initializes with empty books array', () => {
    const { books } = useBooksStore.getState();
    expect(books).toEqual([]);
  });

  it('addBook adds a book to the store', () => {
    const store = useBooksStore.getState();
    store.addBook({
      id: '1',
      title: 'El nombre del viento',
      author: 'Patrick Rothfuss',
      type: 'book',
      status: 'reading',
      createdAt: new Date().toISOString(),
    });
    expect(useBooksStore.getState().books).toHaveLength(1);
    expect(useBooksStore.getState().books[0].title).toBe('El nombre del viento');
    // Reset to avoid contaminating other tests
    useBooksStore.setState({ books: [] });
  });
});

describe('Diary store', () => {
  it('initializes with empty entries array', () => {
    const { entries } = useDiaryStore.getState();
    expect(entries).toEqual([]);
  });

  it('addEntry adds an entry', () => {
    const store = useDiaryStore.getState();
    store.addEntry({
      id: '1',
      bookId: '1',
      date: new Date().toISOString(),
      rating: 5,
      notes: 'Excelente inicio',
    });
    expect(useDiaryStore.getState().entries).toHaveLength(1);
    useDiaryStore.setState({ entries: [] });
  });
});
