import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { documentUpload, imageUpload } from '../middleware/upload.js';
import { AppError } from '../middleware/errorHandler.js';
import { storeUploadedFile, validateFileMagicAndSafety } from '../utils/storage.js';

const router = Router();

router.post(
  '/image',
  requireAuth,
  uploadLimiter,
  imageUpload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'NO_FILE', 'No image file provided.');
      }

      const check = validateFileMagicAndSafety(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      if (!check.valid) {
        throw new AppError(400, 'UNSAFE_FILE', check.reason || 'Invalid image file.');
      }

      const folder = req.query.folder === 'avatars' ? 'avatars' : 'images';
      const stored = await storeUploadedFile({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder,
      });

      res.status(201).json({ success: true, data: { file: stored } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/document',
  requireAuth,
  uploadLimiter,
  documentUpload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'NO_FILE', 'No document file provided.');
      }

      const check = validateFileMagicAndSafety(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      if (!check.valid) {
        throw new AppError(400, 'UNSAFE_FILE', check.reason || 'Invalid document file.');
      }

      const stored = await storeUploadedFile({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: 'documents',
      });

      res.status(201).json({ success: true, data: { file: stored } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
