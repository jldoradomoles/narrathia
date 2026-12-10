// Same rule as api/_username.ts (a test checks both stay identical).
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username);
}

export const USERNAME_FORMAT_ERROR = 'Usa entre 3 y 20 letras minúsculas, números o _';
