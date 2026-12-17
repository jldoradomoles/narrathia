import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { apiPost } from './client';
import type { UploadKind } from '@/lib/uploads';

/**
 * Uploads a JPEG (base64, as pickImage returns it) to Vercel Blob through POST /api/uploads.
 * `upload` resolves with the image's public URL and rejects with an ApiError on failure.
 */
export function useUploadImage() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(async (kind: UploadKind, base64: string) => {
    setUploading(true);
    try {
      const token = await getTokenRef.current();
      const { url } = await apiPost<{ url: string }>('/api/uploads', { kind, data: base64 }, token);
      return url;
    } finally {
      setUploading(false);
    }
  }, []);

  return { upload, uploading };
}
