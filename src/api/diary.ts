import { useApiGet } from './client';

/** A figure of the diary: the month's amount and the running total up to the month's last day. */
export type DiaryFigure = { month: number; total: number };

/** A review of the user's dated in the month (by the day they finished the book, or else when they wrote it). */
export type DiaryReview = {
  id: string;
  rating: number;
  body: string | null;
  /** 'YYYY-MM-DD'. */
  date: string;
  book: { id: string; title: string; author: string; coverUrl: string | null };
};

/** GET /api/diary/summary?month=YYYY-MM. */
export type DiaryMonth = {
  month: string;
  books: DiaryFigure;
  pages: DiaryFigure;
  days: DiaryFigure;
  reviews: DiaryReview[];
};

/** The signed-in user's reading diary for one 'YYYY-MM' month, counting reading days up to `today` ('YYYY-MM-DD'). */
export function useDiaryMonth(month: string, today: string) {
  return useApiGet<DiaryMonth>(`/api/diary/summary?month=${month}&today=${today}`);
}
