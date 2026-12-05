import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { LostFoundItem, type ILostFoundItem } from '../models/LostFoundItem.js';
import { User } from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  isRecordOwner,
  redactSensitiveText,
  sanitizeAuthor,
  type RawAuthorDoc,
} from '../utils/anonymity.js';
import { createAndEmitNotification } from '../utils/notifications.js';

const router = Router();

const createSchema = z.object({
  type: z.enum(['lost', 'found']),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
  category: z.enum([
    'electronics',
    'accessories',
    'books',
    'documents',
    'wallets',
    'keys',
    'clothing',
    'other',
  ]),
  description: z.string().trim().min(10, 'Please provide a helpful description').max(2500),
  location: z.string().trim().min(2, 'Location is required').max(180),
  dateOccurred: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date is required'),
  imageUrl: z.string().trim().nullable().optional(),
  contactPreference: z.string().trim().max(200).optional(),
  isAnonymous: z.boolean().optional(),
  verificationQuestions: z
    .array(z.object({ question: z.string().trim().min(3).max(250) }))
    .max(5)
    .optional(),
});

const updateSchema = createSchema.partial().extend({
  status: z.enum(['Lost', 'Found', 'Claimed', 'Returned']).optional(),
});

const claimSchema = z.object({
  message: z.string().trim().min(5, 'Provide details proving ownership').max(1000),
  isAnonymousClaim: z.boolean().optional(),
  answers: z
    .array(
      z.object({
        question: z.string().trim().min(1),
        answer: z.string().trim().min(1).max(500),
      })
    )
    .optional(),
});

function serializeLostFoundItem(
  item: ILostFoundItem | Record<string, unknown>,
  viewerId?: string | null,
  includeDetails = false
) {
  const raw = item as unknown as {
    _id: unknown;
    type: 'lost' | 'found';
    title: string;
    category: string;
    description: string;
    location: string;
    university: string;
    dateOccurred: Date;
    imageUrl: string | null;
    contactPreference: string;
    status: string;
    approvalStatus: string;
    rejectionReason?: string;
    isAnonymous: boolean;
    author: RawAuthorDoc;
    verificationQuestions?: Array<{ _id?: unknown; question: string }>;
    claims?: Array<{
      _id: unknown;
      claimant: RawAuthorDoc;
      isAnonymousClaim: boolean;
      message: string;
      answers: Array<{ question: string; answer: string }>;
      status: string;
      createdAt: Date;
      reviewedAt?: Date;
    }>;
    recoveredAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  };

  const isMine = isRecordOwner(raw.author, viewerId);

  const base = {
    _id: String(raw._id),
    type: raw.type,
    title: raw.title,
    category: raw.category,
    description: isMine ? raw.description : redactSensitiveText(raw.description),
    location: raw.location,
    university: raw.university,
    dateOccurred: raw.dateOccurred,
    imageUrl: raw.imageUrl,
    contactPreference:
      isMine || raw.status === 'Claimed'
        ? raw.contactPreference
        : 'Via CampusConnect Internal Messaging',
    status: raw.status,
    approvalStatus: raw.approvalStatus || 'approved',
    rejectionReason: isMine ? raw.rejectionReason || '' : '',
    isAnonymous: raw.isAnonymous,
    isMine,
    author: sanitizeAuthor(
      raw.author,
      raw.isAnonymous,
      raw.type === 'found' ? 'Anonymous Finder' : 'Anonymous Student'
    ),
    verificationQuestionsCount: raw.verificationQuestions?.length || 0,
    claimsCount: raw.claims?.length || 0,
    recoveredAt: raw.recoveredAt || null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };

  if (!includeDetails) return base;

  const visibleClaims = (raw.claims || [])
    .filter((c) => isMine || isRecordOwner(c.claimant, viewerId))
    .map((c) => ({
      _id: String(c._id),
      claimant: sanitizeAuthor(c.claimant, c.isAnonymousClaim, 'Anonymous Claimant'),
      isMyClaim: isRecordOwner(c.claimant, viewerId),
      isAnonymousClaim: c.isAnonymousClaim,
      message: c.message,
      answers: c.answers,
      status: c.status,
      createdAt: c.createdAt,
      reviewedAt: c.reviewedAt,
    }));

  return {
    ...base,
    verificationQuestions: raw.verificationQuestions || [],
    claims: visibleClaims,
  };
}

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      type,
      category,
      status,
      location,
      search,
      dateFrom,
      dateTo,
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = { isRemoved: false };
    if (req.user && req.user.role !== 'admin') {
      filter.university = req.user.university;
      filter.$and = [
        {
          $or: [{ approvalStatus: 'approved' }, { author: req.user._id }],
        },
      ];
    } else {
      filter.approvalStatus = 'approved';
      if (req.query.university && typeof req.query.university === 'string') {
        filter.university = req.query.university.trim();
      }
    }

    if (type && ['lost', 'found'].includes(type)) filter.type = type;
    if (category && category !== 'all') filter.category = category;
    if (status && status !== 'all') filter.status = status;
    if (location) filter.location = { $regex: location.trim(), $options: 'i' };

    if (dateFrom || dateTo) {
      const dateRange: Record<string, Date> = {};
      if (dateFrom && !Number.isNaN(Date.parse(dateFrom))) {
        dateRange.$gte = new Date(dateFrom);
      }
      if (dateTo && !Number.isNaN(Date.parse(dateTo))) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        dateRange.$lte = end;
      }
      if (Object.keys(dateRange).length > 0) filter.dateOccurred = dateRange;
    }

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchCond = { $or: [{ title: rx }, { description: rx }, { location: rx }] };
      if (Array.isArray(filter.$and)) {
        (filter.$and as unknown[]).push(searchCond);
      } else {
        filter.$or = searchCond.$or;
      }
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

    const [items, total] = await Promise.all([
      LostFoundItem.find(filter)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      LostFoundItem.countDocuments(filter),
    ]);

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: {
        items: items.map((item) => serializeLostFoundItem(item, viewerId, false)),
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false })
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('claims.claimant', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    if (!item) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Lost & Found report not found.');
    }

    const viewerId = req.user ? String(req.user._id) : null;
    const isAdmin = req.user?.role === 'admin';
    const isMine = isRecordOwner(item.author as unknown as RawAuthorDoc, viewerId);

    if (req.user && !isAdmin && item.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This item belongs to a different university portal pool.');
    }

    if (item.approvalStatus !== 'approved' && !isMine && !isAdmin) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Lost & Found report is pending admin approval.');
    }

    res.json({
      success: true,
      data: { item: serializeLostFoundItem(item, viewerId, true) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createSchema.parse(req.body);
    const initialStatus = data.type === 'lost' ? 'Lost' : 'Found';

    const isAutoApproved = req.user!.role === 'admin';

    const created = await LostFoundItem.create({
      type: data.type,
      title: data.title,
      category: data.category,
      description: data.description,
      location: data.location,
      university: req.user!.university,
      dateOccurred: new Date(data.dateOccurred),
      imageUrl: data.imageUrl || null,
      contactPreference: data.contactPreference || 'CampusConnect Internal Messaging',
      status: initialStatus,
      approvalStatus: isAutoApproved ? 'approved' : 'pending',
      approvedBy: isAutoApproved ? req.user!._id : null,
      approvedAt: isAutoApproved ? new Date() : null,
      isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
      author: req.user!._id,
      verificationQuestions: data.verificationQuestions || [],
    });

    const populated = await LostFoundItem.findById(created._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { item: serializeLostFoundItem(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateSchema.parse(req.body);
    const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false });
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Report not found.');

    if (String(item.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only edit your own reports.');
    }

    if (data.title !== undefined) item.title = data.title;
    if (data.category !== undefined) item.category = data.category;
    if (data.description !== undefined) item.description = data.description;
    if (data.location !== undefined) item.location = data.location;
    if (data.dateOccurred !== undefined) item.dateOccurred = new Date(data.dateOccurred);
    if (data.imageUrl !== undefined) item.imageUrl = data.imageUrl;
    if (data.contactPreference !== undefined) item.contactPreference = data.contactPreference;
    if (data.isAnonymous !== undefined) item.isAnonymous = data.isAnonymous;
    if (data.verificationQuestions !== undefined) {
      item.verificationQuestions = data.verificationQuestions;
    }

    if (data.status && data.status !== item.status) {
      item.status = data.status;
      if (data.status === 'Returned' && !item.recoveredAt) {
        item.recoveredAt = new Date();
        await User.findByIdAndUpdate(item.author, { $inc: { 'stats.itemsRecovered': 1 } });
      }
    }

    await item.save();

    const populated = await LostFoundItem.findById(item._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('claims.claimant', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.json({
      success: true,
      data: { item: serializeLostFoundItem(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false });
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Report not found.');

    if (String(item.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own reports.');
    }

    await item.deleteOne();
    res.json({ success: true, data: { message: 'Lost & Found report deleted.' } });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/claim', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = claimSchema.parse(req.body);
    const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false });
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Report not found.');

    if (String(item.author) === String(req.user!._id)) {
      throw new AppError(400, 'SELF_CLAIM', 'You cannot submit a claim on your own post.');
    }

    if (item.status === 'Returned') {
      throw new AppError(400, 'ALREADY_RETURNED', 'This item has already been marked as returned.');
    }

    item.claims.push({
      claimant: req.user!._id,
      isAnonymousClaim: data.isAnonymousClaim ?? false,
      message: data.message,
      answers: data.answers || [],
      status: 'pending',
      createdAt: new Date(),
    } as never);

    await item.save();

    await createAndEmitNotification({
      recipient: item.author,
      type: 'lost_found_claim',
      title: 'New Ownership Claim Submitted',
      body: `Someone submitted a verification claim for "${item.title}".`,
      link: `/lost-found/${String(item._id)}`,
      metadata: { itemId: String(item._id) },
    });

    const populated = await LostFoundItem.findById(item._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('claims.claimant', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { item: serializeLostFoundItem(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/claims/:claimId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { decision } = z
        .object({ decision: z.enum(['approved', 'rejected']) })
        .parse(req.body);

      const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false });
      if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Report not found.');

      if (String(item.author) !== String(req.user!._id)) {
        throw new AppError(403, 'FORBIDDEN', 'Only the original poster can verify claims.');
      }

      const claim = item.claims.find((c) => String(c._id) === req.params.claimId);
      if (!claim) throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found.');

      claim.status = decision;
      claim.reviewedAt = new Date();
      if (decision === 'approved') {
        item.status = 'Claimed';
      }

      await item.save();

      await createAndEmitNotification({
        recipient: claim.claimant,
        type: 'lost_found_status',
        title:
          decision === 'approved'
            ? 'Your Ownership Claim Was Approved'
            : 'Ownership Claim Update',
        body:
          decision === 'approved'
            ? `Your claim for "${item.title}" was verified! Coordinate handoff via Messages.`
            : `Your claim for "${item.title}" was declined by the poster.`,
        link: `/lost-found/${String(item._id)}`,
        metadata: { itemId: String(item._id), decision },
      });

      const populated = await LostFoundItem.findById(item._id)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('claims.claimant', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .lean();

      res.json({
        success: true,
        data: { item: serializeLostFoundItem(populated!, String(req.user!._id), true) },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
