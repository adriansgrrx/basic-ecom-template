import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';

const ALLOWED_FOLDERS = new Set(['storefront', 'products', 'collections', 'cms', 'hero']);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

let configured = false;

export const DEFAULT_MAX_UPLOAD_MB = 5;
export const HERO_MAX_UPLOAD_MB = 10;

export type UploadProvider = 'cloudinary' | 'local' | 'unconfigured';

export function resolveUploadFolder(raw?: string): string {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'hero') {
    return 'storefront/cms';
  }
  if (ALLOWED_FOLDERS.has(normalized)) {
    return normalized === 'storefront' ? 'storefront' : `storefront/${normalized}`;
  }
  return 'storefront';
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);
}

export function isLocalFallbackEnabled(): boolean {
  return env.nodeEnv !== 'production';
}

export function getUploadProviderStatus(): {
  provider: UploadProvider;
  maxFileSizeMb: number;
  heroMaxFileSizeMb: number;
} {
  if (isCloudinaryConfigured()) {
    return {
      provider: 'cloudinary',
      maxFileSizeMb: DEFAULT_MAX_UPLOAD_MB,
      heroMaxFileSizeMb: HERO_MAX_UPLOAD_MB,
    };
  }
  if (isLocalFallbackEnabled()) {
    return {
      provider: 'local',
      maxFileSizeMb: DEFAULT_MAX_UPLOAD_MB,
      heroMaxFileSizeMb: HERO_MAX_UPLOAD_MB,
    };
  }
  return {
    provider: 'unconfigured',
    maxFileSizeMb: DEFAULT_MAX_UPLOAD_MB,
    heroMaxFileSizeMb: HERO_MAX_UPLOAD_MB,
  };
}

function ensureConfigured(): void {
  if (configured) return;
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
  configured = true;
}

async function saveToLocalUploads(
  buffer: Buffer,
  folder: string,
  mimeType: string
): Promise<string> {
  const ext = MIME_TO_EXT[mimeType] ?? 'jpg';
  const safeSubdir = folder.replace(/^storefront\/?/, '') || 'general';
  const targetDir = path.resolve(__dirname, '../../uploads', safeSubdir);
  await fs.mkdir(targetDir, { recursive: true });

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(targetDir, filename), buffer);

  return `/uploads/${safeSubdir}/${filename}`;
}

export async function uploadImageBuffer(
  buffer: Buffer,
  options?: { folder?: string; mimeType?: string }
): Promise<{ url: string; provider: UploadProvider }> {
  const isHero = (options?.folder ?? '').trim().toLowerCase() === 'hero';
  const folder = resolveUploadFolder(options?.folder);

  if (isCloudinaryConfigured()) {
    ensureConfigured();
    const url = await new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [
            { width: isHero ? 2400 : 1600, crop: 'limit' },
            { quality: 'auto', fetch_format: 'auto' },
          ],
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error('Cloudinary upload failed'));
            return;
          }
          resolve(result.secure_url);
        }
      );
      stream.end(buffer);
    });

    return { url, provider: 'cloudinary' };
  }

  if (isLocalFallbackEnabled()) {
    const url = await saveToLocalUploads(buffer, folder, options?.mimeType ?? 'image/jpeg');
    return { url, provider: 'local' };
  }

  throw new Error('Cloudinary is not configured in environment variables');
}
