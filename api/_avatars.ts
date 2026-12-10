// Gallery avatar keys; the app has the same list in src/lib/avatars.ts (a test checks both match).
export const PRESET_AVATAR_KEYS = [
  'avatar-1', 'avatar-2', 'avatar-3', 'avatar-4', 'avatar-5', 'avatar-6', 'avatar-7', 'avatar-8',
  'avatar-9', 'avatar-10', 'avatar-11', 'avatar-12', 'avatar-13', 'avatar-14', 'avatar-15', 'avatar-dog',
] as const;

/** avatar_url accepts null, "preset:<known key>" or an https URL. */
export function isValidAvatarUrl(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('preset:')) return (PRESET_AVATAR_KEYS as readonly string[]).includes(value.slice(7));
  return /^https:\/\/\S+$/.test(value);
}
