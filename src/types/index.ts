export type ReadingStatus = 'want' | 'reading' | 'finished' | 'abandoned';
export type BookType = 'book' | 'comic' | 'manga' | 'graphic-novel';

export interface Book {
  id: string;
  title: string;
  author: string;
  type: BookType;
  status: ReadingStatus;
  coverUrl?: string;
  isbn?: string;
  genre?: string;
  series?: string;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

export interface DiaryEntry {
  id: string;
  bookId: string;
  date: string;
  rating?: number;
  notes?: string;
  quote?: string;
  emotions?: string[];
}
