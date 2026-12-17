// Rules for POST /api/uploads; the app reuses them from src/lib/uploads.ts.

/** What an uploaded image is for; it is also the folder it is stored in. */
export const UPLOAD_KINDS = ['avatar', 'book-cover', 'club', 'challenge', 'post'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

/** Largest image the API stores. The app shrinks images well below it before sending them. */
export const MAX_UPLOAD_BYTES = 300 * 1024;

export const isUploadKind = (value: unknown): value is UploadKind =>
  typeof value === 'string' && (UPLOAD_KINDS as readonly string[]).includes(value);

/** JPEG files start with FF D8 FF. */
export const isJpeg = (bytes: Uint8Array) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** Whether a URL points to the public Blob store, in any folder. */
export function isOwnBlobUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

/** Whether a URL is an image this app uploaded to its public Blob store (inside `folder`). */
export function isUploadedImage(url: string | null | undefined, folder: UploadKind): url is string {
  if (!url) return false;
  try {
    const { protocol, hostname, pathname } = new URL(url);
    return protocol === 'https:' && hostname.endsWith('.public.blob.vercel-storage.com') && pathname.startsWith(`/${folder}/`);
  } catch {
    return false;
  }
}
