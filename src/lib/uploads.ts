// The API's upload rules, shared so the app never sends an image the API would refuse.
import { MAX_UPLOAD_BYTES, UPLOAD_KINDS, type UploadKind } from '../../api/_uploads';

export { MAX_UPLOAD_BYTES, UPLOAD_KINDS, type UploadKind };

/** How the app crops and shrinks each kind of image before uploading it. */
export const UPLOAD_SETTINGS: Record<UploadKind, { aspect: [number, number]; maxWidth: number }> = {
  avatar: { aspect: [1, 1], maxWidth: 512 },
  'book-cover': { aspect: [2, 3], maxWidth: 800 },
  club: { aspect: [1, 1], maxWidth: 512 },
  // Shown in the square of the challenge's illustration.
  challenge: { aspect: [1, 1], maxWidth: 512 },
  post: { aspect: [4, 3], maxWidth: 1080 },
};

/** Bytes of the file a base64 string holds. */
export function base64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/** The centred rectangle of a `width`×`height` image with the given aspect ratio. */
export function centeredCrop(width: number, height: number, [ax, ay]: [number, number]) {
  const target = ax / ay;
  if (width / height > target) {
    const w = Math.round(height * target);
    return { originX: Math.floor((width - w) / 2), originY: 0, width: w, height };
  }
  const h = Math.round(width / target);
  return { originX: 0, originY: Math.floor((height - h) / 2), width, height: h };
}
