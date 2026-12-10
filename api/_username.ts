// Same rule as src/lib/username.ts (a test checks both stay identical).
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function isValidUsername(username: unknown): username is string {
  return typeof username === 'string' && USERNAME_RE.test(username);
}
