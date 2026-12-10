import { PRESET_AVATAR_KEYS } from '../../api/_avatars';
import { DEFAULT_AVATAR_KEY, PRESET_AVATARS, avatarSource, isRemoteAvatar } from '@/lib/avatars';

const sourceOf = (key: string) => PRESET_AVATARS.find((a) => a.key === key)!.source;

describe('avatars', () => {
  it('has the same gallery keys as the API, in the same order', () => {
    expect(PRESET_AVATARS.map((a) => a.key)).toEqual([...PRESET_AVATAR_KEYS]);
  });

  it('uses avatar-3 by default', () => {
    expect(DEFAULT_AVATAR_KEY).toBe('avatar-3');
  });

  it('resolves a gallery key to its local image', () => {
    expect(avatarSource('preset:avatar-7')).toBe(sourceOf('avatar-7'));
    expect(avatarSource('preset:avatar-dog')).toBe(sourceOf('avatar-dog'));
  });

  it.each(['https://example.com/a.png', 'http://example.com/a.png'])('loads %s as a remote image', (url) => {
    expect(avatarSource(url)).toEqual({ uri: url });
    expect(isRemoteAvatar(url)).toBe(true);
  });

  it.each([null, 'preset:avatar-99', 'algo-raro'])('falls back to the default avatar for %p', (value) => {
    expect(avatarSource(value)).toBe(sourceOf('avatar-3'));
    expect(isRemoteAvatar(value)).toBe(false);
  });
});
