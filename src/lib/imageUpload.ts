/**
 * Utilitas validasi dan kompresi gambar unggahan Admin agar tersimpan permanen
 * di Firestore dengan ukuran ringan namun tetap tajam untuk kartu dunia & cerita.
 */

export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_DATA_URL_LENGTH = 240_000; // Di bawah batas 250.000 karakter Firestore rules
export const ACCEPTED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const WORLD_IMAGE_TARGET_WIDTH = 960;
export const WORLD_IMAGE_TARGET_HEIGHT = 540;

export function isAcceptedImageMimeType(type: string): boolean {
  return (ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(type);
}

export function isSafeWorldImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0) return true;
  if (trimmed.length > 250_000) return false;
  return /^(?:\/|https:\/\/|data:image\/(?:jpeg|png|webp);base64,)/.test(trimmed);
}

export function isDataUrlImage(url: string): boolean {
  return /^data:image\/(?:jpeg|png|webp);base64,/.test(url.trim());
}

export function estimateDataUrlSizeKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Length = dataUrl.length - commaIdx - 1;
  const bytes = Math.round((base64Length * 3) / 4);
  return Math.max(1, Math.round(bytes / 1024));
}

export function computeFitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth = WORLD_IMAGE_TARGET_WIDTH,
  maxHeight = WORLD_IMAGE_TARGET_HEIGHT
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(1, maxWidth / srcWidth, maxHeight / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

export function validateRawImageFile(file: { type: string; size: number }): string | null {
  if (!isAcceptedImageMimeType(file.type)) {
    return 'Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP.';
  }
  if (file.size <= 0) {
    return 'File gambar kosong atau tidak dapat dibaca.';
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return 'Ukuran file terlalu besar (maksimal 10 MB sebelum kompresi).';
  }
  return null;
}

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxLength?: number;
  preserveTransparency?: boolean;
}

export async function compressImageFileToDataUrl(
  file: File,
  options: CompressImageOptions = {}
): Promise<{
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}> {
  const validationError = validateRawImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const targetMaxWidth = options.maxWidth ?? WORLD_IMAGE_TARGET_WIDTH;
  const targetMaxHeight = options.maxHeight ?? WORLD_IMAGE_TARGET_HEIGHT;
  const maxLength = Math.min(options.maxLength ?? MAX_IMAGE_DATA_URL_LENGTH, MAX_IMAGE_DATA_URL_LENGTH);
  const preserveTransparency = Boolean(options.preserveTransparency);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar. Pastikan file tidak rusak.'));
      el.src = objectUrl;
    });

    const initialDims = computeFitDimensions(
      img.naturalWidth,
      img.naturalHeight,
      targetMaxWidth,
      targetMaxHeight
    );
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar kanvas.');
    }

    const attempts: { maxScale: number; quality: number; mime: 'image/webp' | 'image/png' | 'image/jpeg' }[] =
      preserveTransparency
        ? [
            { maxScale: 1, quality: 0.9, mime: 'image/webp' },
            { maxScale: 1, quality: 0.9, mime: 'image/png' },
            { maxScale: 0.78, quality: 0.85, mime: 'image/webp' },
            { maxScale: 0.65, quality: 0.8, mime: 'image/png' },
            { maxScale: 0.55, quality: 0.7, mime: 'image/jpeg' },
          ]
        : [
            { maxScale: 1, quality: 0.82, mime: 'image/webp' },
            { maxScale: 1, quality: 0.72, mime: 'image/jpeg' },
            { maxScale: 0.85, quality: 0.65, mime: 'image/jpeg' },
            { maxScale: 0.7, quality: 0.56, mime: 'image/jpeg' },
            { maxScale: 0.55, quality: 0.48, mime: 'image/jpeg' },
          ];

    for (const attempt of attempts) {
      const w = Math.max(1, Math.round(initialDims.width * attempt.maxScale));
      const h = Math.max(1, Math.round(initialDims.height * attempt.maxScale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      // Fallback jika browser tidak mengekspor WebP
      if (attempt.mime === 'image/webp' && !dataUrl.startsWith('data:image/webp;base64,')) {
        dataUrl = canvas.toDataURL(preserveTransparency ? 'image/png' : 'image/jpeg', attempt.quality);
      }

      if (dataUrl.length <= maxLength && isDataUrlImage(dataUrl)) {
        return {
          dataUrl,
          sizeKb: estimateDataUrlSizeKb(dataUrl),
          width: w,
          height: h,
        };
      }
    }

    throw new Error(
      'Foto masih terlalu padat setelah dikompresi. Coba pilih gambar dengan resolusi lebih kecil.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
