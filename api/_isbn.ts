// ISBNs travel as their 13 digits: books.isbn keeps that form, so one book has one ISBN to compare.

const ean13CheckDigit = (first12: string) => {
  const sum = [...first12].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
};

/**
 * The ISBN-13 of an ISBN-10 or ISBN-13 (dashes and spaces allowed), or null when it is not a valid ISBN.
 * A barcode scanned from a book is its ISBN-13 (978 or 979 prefix); other EAN-13 codes are not books.
 */
export function normalizeIsbn(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.replace(/[\s-]/g, '').toUpperCase();

  if (/^\d{13}$/.test(value)) {
    if (!/^97[89]/.test(value)) return null;
    return ean13CheckDigit(value.slice(0, 12)) === value[12] ? value : null;
  }

  if (/^\d{9}[\dX]$/.test(value)) {
    const sum = [...value].reduce((acc, c, i) => acc + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    if (sum % 11 !== 0) return null;
    const first12 = `978${value.slice(0, 9)}`;
    return first12 + ean13CheckDigit(first12);
  }

  return null;
}
