import { useApiGet } from './client';

export type UserChallenge = {
  id: string;
  status: 'active' | 'completed' | 'failed' | 'abandoned';
  progress: number;
  challenge: { id: string; title: string; type: string; targetValue: number };
};

/** Loads the challenges the signed-in user is currently taking part in. */
export function useMyActiveChallenges() {
  return useApiGet<{ items: UserChallenge[]; total: number }>('/api/user-challenges?status=active');
}
