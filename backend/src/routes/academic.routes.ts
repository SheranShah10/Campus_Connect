import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { AcademicRequest, type IAcademicRequest } from '../models/AcademicRequest.js';
import { Resource } from '../models/Resource.js';
import { User } from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { isRecordOwner, sanitizeAuthor, type RawAuthorDoc } from '../utils/anonymity.js';
import { createAndEmitNotification } from '../utils/notifications.js';

const router = Router();

const attachmentSchema = z.object({
  url: z.string().min(1),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().nonnegative(),
});

const resourceTypes = [
  'Assignment',
  'Past Paper',
  'Lecture Notes',
  'Presentation',
  'Study Guide',
  'Lab Manual',
  'Course Material',
  'Other',
] as const;

const createSchema = z.object({
  title: z.string().trim().min(4, 'Title is required').max(180),
  courseName: z.string().trim().min(2, 'Course name is required').max(140),
  courseCode: z.string().trim().min(2, 'Course code is required').max(30),
  department: z.string().trim().min(2, 'Department is required').max(120),
  semester: z.string().trim().min(1, 'Semester is required').max(40),
  resourceType: z.enum(resourceTypes),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  deadline: z.string().nullable().optional(),
  attachments: z.array(attachmentSchema).max(5).optional(),
  isAnonymous: z.boolean().optional(),
});

const updateSchema = createSchema.partial().extend({
  status: z.enum(['Open', 'In Progress', 'Fulfilled', 'Closed']).optional(),
});

const responseSchema = z.object({
  message: z.string().trim().min(3, 'Response message is required').max(3000),
  attachments: z.array(attachmentSchema).max(5).optional(),
  isAnonymous: z.boolean().optional(),
  shareToLibrary: z.boolean().optional(),
});

function serializeAcademicRequest(
  doc: IAcademicRequest | Record<string, unknown>,
  viewerId?: string | null,
  includeResponses = false
) {
  const raw = doc as unknown as {
    _id: unknown;
    title: string;
    courseName: string;
    courseCode: string;
    department: string;
    university: string;
    semester: string;
    resourceType: string;
    description: string;
    deadline?: Date | null;
    attachments: Array<{
      url: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
    }>;
    status: string;
    isAnonymous: boolean;
    author: RawAuthorDoc;
    responses?: Array<{
      _id: unknown;
      responder: RawAuthorDoc;
      isAnonymous: boolean;
      message: string;
      attachments: Array<{
        url: string;
        originalName: string;
        mimeType: string;
        sizeBytes: number;
      }>;
      helpfulVoters: unknown[];
      ratingSum: number;
      ratingCount: number;
      ratingsByUser?: Array<{ user: unknown; score: number }>;
      isAcceptedAnswer: boolean;
      createdAt: Date;
    }>;
    fulfilledAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  };

  const isMine = isRecordOwner(raw.author, viewerId);

  const base = {
    _id: String(raw._id),
    title: raw.title,
    courseName: raw.courseName,
    courseCode: raw.courseCode,
    department: raw.department,
    university: raw.university,
    semester: raw.semester,
    resourceType: raw.resourceType,
    description: raw.description,
    deadline: raw.deadline || null,
    attachments: raw.attachments || [],
    status: raw.status,
    isAnonymous: raw.isAnonymous,
    isMine,
    author: sanitizeAuthor(raw.author, raw.isAnonymous, 'Anonymous Student'),
    responsesCount: raw.responses?.length || 0,
    fulfilledAt: raw.fulfilledAt || null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };

  if (!includeResponses) return base;

  return {
    ...base,
    responses: (raw.responses || []).map((r) => {
      const myRating = viewerId
        ? r.ratingsByUser?.find((x) => String(x.user) === viewerId)?.score || 0
        : 0;
      const hasVotedHelpful = viewerId
        ? (r.helpfulVoters || []).some((v) => String(v) === viewerId)
        : false;
      return {
        _id: String(r._id),
        responder: sanitizeAuthor(r.responder, r.isAnonymous, 'Anonymous Helper'),
        isAnonymous: r.isAnonymous,
        isMine: isRecordOwner(r.responder, viewerId),
        message: r.message,
        attachments: r.attachments || [],
        helpfulCount: r.helpfulVoters?.length || 0,
        hasVotedHelpful,
        averageRating: r.ratingCount > 0 ? Number((r.ratingSum / r.ratingCount).toFixed(1)) : 0,
        ratingCount: r.ratingCount,
        myRating,
        isAcceptedAnswer: r.isAcceptedAnswer,
        createdAt: r.createdAt,
      };
    }),
  };
}

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      resourceType,
      status,
      department,
      courseCode,
      semester,
      search,
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = { isRemoved: false };
    if (req.user && req.user.role !== 'admin') {
      filter.university = req.user.university;
    } else if (req.query.university && typeof req.query.university === 'string') {
      filter.university = req.query.university.trim();
    }
    if (resourceType && resourceType !== 'all') filter.resourceType = resourceType;
    if (status && status !== 'all') filter.status = status;
    if (department && department !== 'all') {
      filter.department = { $regex: department.trim(), $options: 'i' };
    }
    if (courseCode) {
      filter.courseCode = { $regex: courseCode.trim(), $options: 'i' };
    }
    if (semester && semester !== 'all') {
      filter.semester = { $regex: semester.trim(), $options: 'i' };
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: rx },
        { courseName: rx },
        { courseCode: rx },
        { department: rx },
        { description: rx },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

    const [requests, total] = await Promise.all([
      AcademicRequest.find(filter)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      AcademicRequest.countDocuments(filter),
    ]);

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: {
        requests: requests.map((r) => serializeAcademicRequest(r, viewerId, false)),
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
    const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false })
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('responses.responder', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    if (!request) {
      throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');
    }

    if (req.user && req.user.role !== 'admin' && request.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This request belongs to a different university portal pool.');
    }

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: { request: serializeAcademicRequest(request, viewerId, true) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createSchema.parse(req.body);
    const created = await AcademicRequest.create({
      title: data.title,
      courseName: data.courseName,
      courseCode: data.courseCode.toUpperCase(),
      department: data.department,
      university: req.user!.university,
      semester: data.semester,
      resourceType: data.resourceType,
      description: data.description,
      deadline: data.deadline && !Number.isNaN(Date.parse(data.deadline)) ? new Date(data.deadline) : null,
      attachments: data.attachments || [],
      isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
      author: req.user!._id,
      status: 'Open',
    });

    const populated = await AcademicRequest.findById(created._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { request: serializeAcademicRequest(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateSchema.parse(req.body);
    const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false });
    if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

    if (String(request.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only update your own academic requests.');
    }

    if (data.title !== undefined) request.title = data.title;
    if (data.courseName !== undefined) request.courseName = data.courseName;
    if (data.courseCode !== undefined) request.courseCode = data.courseCode.toUpperCase();
    if (data.department !== undefined) request.department = data.department;
    if (data.semester !== undefined) request.semester = data.semester;
    if (data.resourceType !== undefined) request.resourceType = data.resourceType;
    if (data.description !== undefined) request.description = data.description;
    if (data.deadline !== undefined) {
      request.deadline = data.deadline ? new Date(data.deadline) : null;
    }
    if (data.isAnonymous !== undefined) request.isAnonymous = data.isAnonymous;
    if (data.status && data.status !== request.status) {
      request.status = data.status;
      if (data.status === 'Fulfilled' && !request.fulfilledAt) {
        request.fulfilledAt = new Date();
      }
    }

    await request.save();

    const populated = await AcademicRequest.findById(request._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('responses.responder', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.json({
      success: true,
      data: { request: serializeAcademicRequest(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false });
    if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

    if (String(request.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own academic requests.');
    }

    await request.deleteOne();
    res.json({ success: true, data: { message: 'Academic request deleted.' } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/responses',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = responseSchema.parse(req.body);
      const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false });
      if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

      if (request.status === 'Closed') {
        throw new AppError(400, 'REQUEST_CLOSED', 'This request has been closed.');
      }

      const isAnonymous = data.isAnonymous ?? req.user!.defaultAnonymousMode;
      const attachments = data.attachments || [];

      request.responses.push({
        responder: req.user!._id,
        isAnonymous,
        message: data.message,
        attachments,
        helpfulVoters: [],
        ratingSum: 0,
        ratingCount: 0,
        ratingsByUser: [],
        isAcceptedAnswer: false,
        createdAt: new Date(),
      } as never);

      if (request.status === 'Open') {
        request.status = 'In Progress';
      }

      await request.save();

      // Optionally archive shared attachments directly into the searchable Resource Library
      if (data.shareToLibrary !== false && attachments.length > 0) {
        const firstFile = attachments[0];
        await Resource.create({
          title: `${request.courseCode}: ${request.title}`,
          description: data.message,
          courseName: request.courseName,
          courseCode: request.courseCode,
          department: request.department,
          university: request.university,
          semester: request.semester,
          resourceType: request.resourceType,
          fileUrl: firstFile.url,
          originalName: firstFile.originalName,
          mimeType: firstFile.mimeType,
          sizeBytes: firstFile.sizeBytes,
          tags: [request.courseCode, request.resourceType, request.department],
          isAnonymous,
          author: req.user!._id,
          linkedRequestId: request._id,
        });
        await User.findByIdAndUpdate(req.user!._id, {
          $inc: { 'stats.resourcesShared': 1 },
        });
      }

      if (String(request.author) !== String(req.user!._id)) {
        await createAndEmitNotification({
          recipient: request.author,
          type: attachments.length > 0 ? 'resource_uploaded' : 'academic_response',
          title:
            attachments.length > 0
              ? 'Requested Resource Uploaded'
              : 'New Response on Your Academic Request',
          body: `A peer responded to "${request.title}" (${request.courseCode}).`,
          link: `/academic-help/${String(request._id)}`,
          metadata: { requestId: String(request._id) },
        });
      }

      const populated = await AcademicRequest.findById(request._id)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('responses.responder', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .lean();

      res.status(201).json({
        success: true,
        data: { request: serializeAcademicRequest(populated!, String(req.user!._id), true) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/responses/:responseId/helpful',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false });
      if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

      const response = request.responses.find((r) => String(r._id) === req.params.responseId);
      if (!response) throw new AppError(404, 'RESPONSE_NOT_FOUND', 'Response not found.');

      const userIdStr = String(req.user!._id);
      const idx = response.helpfulVoters.findIndex((id) => String(id) === userIdStr);
      if (idx >= 0) {
        response.helpfulVoters.splice(idx, 1);
      } else {
        response.helpfulVoters.push(req.user!._id);
        await User.findByIdAndUpdate(response.responder, {
          $inc: { 'stats.helpfulCount': 1 },
        });
      }

      await request.save();

      const populated = await AcademicRequest.findById(request._id)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('responses.responder', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .lean();

      res.json({
        success: true,
        data: { request: serializeAcademicRequest(populated!, userIdStr, true) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/responses/:responseId/rate',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { score, accept } = z
        .object({
          score: z.number().int().min(1).max(5).optional(),
          accept: z.boolean().optional(),
        })
        .parse(req.body);

      const request = await AcademicRequest.findOne({ _id: req.params.id, isRemoved: false });
      if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

      const response = request.responses.find((r) => String(r._id) === req.params.responseId);
      if (!response) throw new AppError(404, 'RESPONSE_NOT_FOUND', 'Response not found.');

      const userIdStr = String(req.user!._id);

      if (score !== undefined) {
        const existingRating = response.ratingsByUser.find(
          (r) => String(r.user) === userIdStr
        );
        if (existingRating) {
          response.ratingSum += score - existingRating.score;
          existingRating.score = score;
        } else {
          response.ratingsByUser.push({ user: req.user!._id, score });
          response.ratingSum += score;
          response.ratingCount += 1;
        }
      }

      if (accept === true && String(request.author) === userIdStr) {
        response.isAcceptedAnswer = true;
        request.status = 'Fulfilled';
        request.fulfilledAt = new Date();
      }

      await request.save();

      const populated = await AcademicRequest.findById(request._id)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('responses.responder', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .lean();

      res.json({
        success: true,
        data: { request: serializeAcademicRequest(populated!, userIdStr, true) },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
