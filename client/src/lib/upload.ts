import { apiRequest } from '@/lib/api';

export const DEFAULT_MAX_FILE_SIZE_MB = 5;
export const HERO_MAX_FILE_SIZE_MB = 10;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export type UploadFolder = 'products' | 'collections' | 'cms' | 'hero' | 'storefront';

export function getMaxFileSizeMb(folder: UploadFolder = 'storefront'): number {
  return folder === 'hero' ? HERO_MAX_FILE_SIZE_MB : DEFAULT_MAX_FILE_SIZE_MB;
}

export function validateImageFiles(files: File[], maxSizeMb = DEFAULT_MAX_FILE_SIZE_MB): void {
  const maxBytes = maxSizeMb * 1024 * 1024;
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) {
      throw new Error(`"${file.name}" is not a supported format (JPG, PNG, WebP, or AVIF only).`);
    }
    if (file.size > maxBytes) {
      throw new Error(`"${file.name}" exceeds the ${maxSizeMb} MB size limit.`);
    }
  }
}

export async function uploadSingleImage(
  file: File,
  folder: UploadFolder = 'storefront'
): Promise<{ url: string; provider: string }> {
  validateImageFiles([file], getMaxFileSizeMb(folder));
  const formData = new FormData();
  formData.append('image', file);

  return apiRequest<{ url: string; provider: string }>(
    `/admin/upload?folder=${encodeURIComponent(folder)}`,
    {
      method: 'POST',
      body: formData,
    }
  );
}

export async function uploadMultipleImages(
  files: File[],
  folder: UploadFolder = 'products'
): Promise<{ urls: string[]; provider: string }> {
  validateImageFiles(files, getMaxFileSizeMb(folder));
  const formData = new FormData();
  for (const file of files) {
    formData.append('images', file);
  }

  return apiRequest<{ urls: string[]; provider: string }>(
    `/admin/upload-many?folder=${encodeURIComponent(folder)}`,
    {
      method: 'POST',
      body: formData,
    }
  );
}
