import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { ensureSeedData } from './seed/seed.js';
import { generalApiLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOAD_DIR } from './utils/storage.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import lostFoundRoutes from './routes/lostFound.routes.js';
import academicRoutes from './routes/academic.routes.js';
import resourcesRoutes from './routes/resources.routes.js';
import communityRoutes from './routes/community.routes.js';
import messagesRoutes from './routes/messages.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import searchRoutes from './routes/search.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import adminRoutes from './routes/admin.routes.js';
import docsRoutes from './routes/docs.routes.js';

let dbInitPromise: Promise<void> | null = null;

async function ensureDbReady(): Promise<void> {
  if (process.env.VITEST) return;
  if (!dbInitPromise) {
    dbInitPromise = connectDB()
      .then(() => ensureSeedData(false))
      .catch((err) => {
        dbInitPromise = null;
        throw err;
      });
  }
  await dbInitPromise;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>([env.frontendUrl]);
  if (process.env.VERCEL_URL) allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  if (process.env.RENDER_EXTERNAL_URL) allowedOrigins.add(process.env.RENDER_EXTERNAL_URL);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.vercel.app')) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.get('/api/health', async (_req, res) => {
    let dbStatus = 'connected';
    let dbError: string | null = null;
    try {
      await ensureDbReady();
    } catch (err) {
      dbStatus = 'error';
      dbError = err instanceof Error ? err.message : 'Unknown DB error';
    }

    const rawUri = env.mongodbUri || '';
    const match = rawUri.match(/^mongodb(?:\+srv)?:\/\/([^:]+):([^@]+)@([^/?]+)\/?([^?]*)/);
    res.json({
      success: dbStatus === 'connected',
      data: {
        status: dbStatus === 'connected' ? 'ok' : 'degraded',
        dbStatus,
        dbError,
        uriCheck: match
          ? {
              user: match[1],
              pwLen: match[2].length,
              pwStartsWithC: match[2].startsWith('C'),
              pwEndsWith6: match[2].endsWith('6'),
              pwHasQuotesOrSpace: /[\s"']/.test(match[2]),
              host: match[3],
              dbName: match[4] || '(default)',
            }
          : { parsed: false, len: rawUri.length },
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use(async (_req, _res, next) => {
    try {
      await ensureDbReady();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  // Basic NoSQL operator key sanitization on request body & query
  app.use((req, _res, next) => {
    const sanitizeObj = (obj: unknown): void => {
      if (!obj || typeof obj !== 'object') return;
      for (const key of Object.keys(obj as Record<string, unknown>)) {
        if (key.startsWith('$') || key.includes('.')) {
          delete (obj as Record<string, unknown>)[key];
        } else {
          sanitizeObj((obj as Record<string, unknown>)[key]);
        }
      }
    };
    sanitizeObj(req.body);
    next();
  });

  // Serve locally uploaded media & academic documents safely
  const uploadStaticMiddleware = express.static(UPLOAD_DIR, {
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const ext = path.extname(filePath).toLowerCase();
      if (['.pdf', '.docx', '.pptx'].includes(ext)) {
        res.setHeader('Content-Disposition', 'inline');
      }
    },
  });
  app.use('/uploads', uploadStaticMiddleware);
  app.use('/api/uploads-file', uploadStaticMiddleware);

  app.use('/api', generalApiLimiter);

  app.use('/api/docs', docsRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/lost-found', lostFoundRoutes);
  app.use('/api/academic-requests', academicRoutes);
  app.use('/api/resources', resourcesRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'API route not found.' },
    });
  });

  app.use(errorHandler);

  return app;
}
