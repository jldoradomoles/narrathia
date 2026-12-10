import type { ImageSource } from 'expo-image';

// Same keys as api/_avatars.ts (a test checks both match).
export const PRESET_AVATARS: readonly { key: string; source: number }[] = [
  { key: 'avatar-1', source: require('../../assets/images/avatars/avatar-1.webp') },
  { key: 'avatar-2', source: require('../../assets/images/avatars/avatar-2.webp') },
  { key: 'avatar-3', source: require('../../assets/images/avatars/avatar-3.webp') },
  { key: 'avatar-4', source: require('../../assets/images/avatars/avatar-4.webp') },
  { key: 'avatar-5', source: require('../../assets/images/avatars/avatar-5.webp') },
  { key: 'avatar-6', source: require('../../assets/images/avatars/avatar-6.webp') },
  { key: 'avatar-7', source: require('../../assets/images/avatars/avatar-7.webp') },
  { key: 'avatar-8', source: require('../../assets/images/avatars/avatar-8.webp') },
  { key: 'avatar-9', source: require('../../assets/images/avatars/avatar-9.webp') },
  { key: 'avatar-10', source: require('../../assets/images/avatars/avatar-10.webp') },
  { key: 'avatar-11', source: require('../../assets/images/avatars/avatar-11.webp') },
  { key: 'avatar-12', source: require('../../assets/images/avatars/avatar-12.webp') },
  { key: 'avatar-13', source: require('../../assets/images/avatars/avatar-13.webp') },
  { key: 'avatar-14', source: require('../../assets/images/avatars/avatar-14.webp') },
  { key: 'avatar-15', source: require('../../assets/images/avatars/avatar-15.webp') },
  { key: 'avatar-dog', source: require('../../assets/images/avatars/avatar-dog.webp') },
];

export const DEFAULT_AVATAR_KEY = 'avatar-3';

const PRESET_PREFIX = 'preset:';

/** avatar_url value for a gallery avatar. */
export const presetAvatarUrl = (key: string) => `${PRESET_PREFIX}${key}`;

/** The gallery key stored in avatar_url, or null when it holds no known one. */
export function presetKeyOf(avatarUrl: string | null): string | null {
  if (!avatarUrl?.startsWith(PRESET_PREFIX)) return null;
  const key = avatarUrl.slice(PRESET_PREFIX.length);
  return PRESET_AVATARS.some((a) => a.key === key) ? key : null;
}

export function isRemoteAvatar(avatarUrl: string | null): boolean {
  return !!avatarUrl && /^https?:\/\//.test(avatarUrl);
}

/** What to show for an avatar_url: the gallery image, the remote one, or the default avatar. */
export function avatarSource(avatarUrl: string | null): ImageSource | number {
  if (avatarUrl && isRemoteAvatar(avatarUrl)) return { uri: avatarUrl };
  const key = presetKeyOf(avatarUrl) ?? DEFAULT_AVATAR_KEY;
  return PRESET_AVATARS.find((a) => a.key === key)!.source;
}
