import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

export const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const UPLOAD_DIR = process.env.VERCEL
  ? path.join('/tmp', 'campusconnect-uploads')
  : path.resolve(process.cwd(), 'uploads');

if (
  env.storageProvider === 'cloudinary' &&
  env.cloudinaryCloudName &&
  env.cloudinaryApiKey &&
  env.cloudinaryApiSecret
) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

/**
 * Performs magic-byte validation and basic malware/executable signature screening
 * to prevent disguised executables, scripts, or spoofed MIME uploads.
 */
export function validateFileMagicAndSafety(
  buffer: Buffer,
  declaredMime: string,
  originalName: string
): { valid: boolean; reason?: string } {
  if (!buffer || buffer.length === 0) {
    return { valid: false, reason: 'Uploaded file is empty.' };
  }

  const ext = path.extname(originalName).toLowerCase();

  // Reject executable or script signatures regardless of extension
  const headAscii = buffer.subarray(0, 64).toString('utf8').toLowerCase();
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // PE/EXE "MZ"
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) || // ELF
    headAscii.startsWith('#!') ||
    headAscii.includes('<script') ||
    headAscii.includes('<?php')
  ) {
    return { valid: false, reason: 'File failed security & malware signature screening.' };
  }

  if (declaredMime === 'application/pdf' || ext === '.pdf') {
    const isPdf = buffer.subarray(0, 4).toString('ascii') === '%PDF';
    return isPdf
      ? { valid: true }
      : { valid: false, reason: 'Invalid PDF file header.' };
  }

  if (declaredMime === 'image/png' || ext === '.png') {
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    return isPng
      ? { valid: true }
      : { valid: false, reason: 'Invalid PNG image header.' };
  }

  if (declaredMime === 'image/jpeg' || ext === '.jpg' || ext === '.jpeg') {
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return isJpeg
      ? { valid: true }
      : { valid: false, reason: 'Invalid JPEG image header.' };
  }

  if (declaredMime === 'image/webp' || ext === '.webp') {
    const isRiff = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
    const isWebp = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    return isRiff && isWebp
      ? { valid: true }
      : { valid: false, reason: 'Invalid WEBP image header.' };
  }

  if (
    declaredMime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    declaredMime ===
      'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    ext === '.docx' ||
    ext === '.pptx'
  ) {
    // OOXML documents are ZIP containers starting with PK\x03\x04
    const isZip =
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04;
    return isZip
      ? { valid: true }
      : { valid: false, reason: 'Invalid DOCX/PPTX archive header.' };
  }

  return { valid: false, reason: 'Unsupported file format.' };
}

export interface StoredFileResult {
  url: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export async function storeUploadedFile(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder: 'images' | 'documents' | 'avatars';
}): Promise<StoredFileResult> {
  const safeBaseName = path
    .basename(params.originalName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);

  if (
    env.storageProvider === 'cloudinary' &&
    env.cloudinaryCloudName &&
    env.cloudinaryApiKey &&
    env.cloudinaryApiSecret
  ) {
    const uploadResult = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `campusconnect/${params.folder}`,
          resource_type: params.mimeType.startsWith('image/') ? 'image' : 'raw',
        },
        (err, result) => {
          if (err || !result) return reject(err || new Error('Cloudinary upload failed'));
          resolve(result);
        }
      );
      stream.end(params.buffer);
    });

    return {
      url: uploadResult.secure_url,
      originalName: safeBaseName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  const targetDir = path.join(UPLOAD_DIR, params.folder);
  await fs.mkdir(targetDir, { recursive: true });

  const ext = path.extname(safeBaseName).toLowerCase() || '.bin';
  const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(targetDir, uniqueName);
  await fs.writeFile(fullPath, params.buffer);

  return {
    url: `/uploads/${params.folder}/${uniqueName}`,
    originalName: safeBaseName,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
  };
}
