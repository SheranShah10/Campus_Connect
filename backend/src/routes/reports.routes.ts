import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { Report } from '../models/Report.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const reportSchema = z.object({
  targetType: z.enum([
    'lost-found',
    'academic-request',
    'resource',
    'community-post',
    'user',
  ]),
  targetId: z.string().min(1),
  targetTitle: z.string().max(200).optional(),
  reason: z.string().trim().min(3, 'Please specify a reason').max(150),
  details: z.string().trim().max(1500).optional(),
});

router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = reportSchema.parse(req.body);
    const report = await Report.create({
      reporter: req.user!._id,
      targetType: data.targetType,
      targetId: data.targetId,
      targetTitle: data.targetTitle || '',
      reason: data.reason,
      details: data.details || '',
    });

    res.status(201).json({
      success: true,
      data: {
        report: {
          _id: String(report._id),
          status: report.status,
          createdAt: report.createdAt,
        },
        message: 'Thank you. Our moderation team has received your report.',
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
