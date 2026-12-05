import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') !== 'production',
  port: Number(process.env.PORT || 5000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusconnect',
  jwtSecret:
    process.env.JWT_SECRET ||
    'campusconnect-fallback-dev-secret-replace-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'cc_token',
  cookieSecure:
    process.env.COOKIE_SECURE === 'true' ||
    (process.env.COOKIE_SECURE !== 'false' && Boolean(process.env.VERCEL)),
  allowStandardEduDomains: process.env.ALLOW_STANDARD_EDU_DOMAINS !== 'false',
  storageProvider: (process.env.STORAGE_PROVIDER || 'local') as 'local' | 'cloudinary',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  maxImageSizeBytes: Number(process.env.MAX_IMAGE_SIZE_MB || 5) * 1024 * 1024,
  maxDocSizeBytes: Number(process.env.MAX_DOC_SIZE_MB || 15) * 1024 * 1024,
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'CampusConnect <no-reply@campusconnect.edu>',
};
