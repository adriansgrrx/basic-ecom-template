import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

function parseCloudinaryUrl(rawUrl: string): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} {
  const cleaned = rawUrl
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^CLOUDINARY_URL=/i, '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  if (!cleaned) {
    return { cloudName: '', apiKey: '', apiSecret: '' };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'cloudinary:') {
      return { cloudName: '', apiKey: '', apiSecret: '' };
    }
    return {
      cloudName: parsed.hostname || '',
      apiKey: decodeURIComponent(parsed.username || ''),
      apiSecret: decodeURIComponent(parsed.password || ''),
    };
  } catch {
    return { cloudName: '', apiKey: '', apiSecret: '' };
  }
}

const fromUrl = parseCloudinaryUrl(process.env.CLOUDINARY_URL ?? '');

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mongodbUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,
  cloudinaryUrl: process.env.CLOUDINARY_URL ?? '',
  cloudinaryCloudName: fromUrl.cloudName || process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: fromUrl.apiKey || process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: fromUrl.apiSecret || process.env.CLOUDINARY_API_SECRET || '',
  resendApiKey: process.env.RESEND_API_KEY ?? '',
  emailFrom: process.env.EMAIL_FROM ?? '',
  merchantOrderEmail: process.env.MERCHANT_ORDER_EMAIL || process.env.ADMIN_EMAIL || '',
  turnstileSecret: (process.env.TURNSTILE_SECRET ?? '').trim(),
  turnstileHostnames: (process.env.TURNSTILE_HOSTNAMES ?? '')
    .split(',')
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean),
};
