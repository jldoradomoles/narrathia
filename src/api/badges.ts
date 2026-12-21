import { toIsoDay } from '@/lib/dates';
import { useApiGet } from './client';

export type BadgeKey = 'gran-lector' | 'explorador' | 'critico';

/** The signed-in user's badges and how many times they earned each (0 = not yet). */
export function useBadges() {
  return useApiGet<{ items: { key: BadgeKey; count: number }[] }>(`/api/badges?today=${toIsoDay(new Date())}`);
}
