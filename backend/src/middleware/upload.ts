import multer from 'multer';
import { env } from '../config/env.js';
import { ALLOWED_DOC_MIME, ALLOWED_IMAGE_MIME } from '../utils/storage.js';

const memoryStorage = multer.memoryStorage();

export const imageUpload = multer({
  storage: memoryStorage,
  limits: { fileSize: env.maxImageSizeBytes },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WEBP images are permitted.'));
      return;
    }
    cb(null, true);
  },
});

export const documentUpload = multer({
  storage: memoryStorage,
  limits: { fileSize: env.maxDocSizeBytes },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIME.has(file.mimetype)) {
      cb(new Error('Only PDF, DOCX, PPTX, JPG, PNG, and WEBP files are permitted.'));
      return;
    }
    cb(null, true);
  },
});
