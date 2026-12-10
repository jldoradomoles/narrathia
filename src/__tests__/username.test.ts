import { USERNAME_RE as API_USERNAME_RE } from '../../api/_username';
import { USERNAME_RE, isValidUsername } from '@/lib/username';

describe('username rule', () => {
  it('is the same in the app and in the API', () => {
    expect(USERNAME_RE.source).toBe(API_USERNAME_RE.source);
    expect(USERNAME_RE.flags).toBe(API_USERNAME_RE.flags);
  });

  it.each(['ana', 'lectora_92', 'a_b_c_d_e_f_g_h_i_j_'])('accepts %s', (name) => {
    expect(isValidUsername(name)).toBe(true);
  });

  it.each(['', 'ab', 'Mi Usuario', 'Ana', 'ana.lee', 'ñandú', 'a'.repeat(21)])('rejects %p', (name) => {
    expect(isValidUsername(name)).toBe(false);
  });
});
