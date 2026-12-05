import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { Resource, type IResource } from '../models/Resource.js';
import { User } from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { isRecordOwner, sanitizeAuthor, type RawAuthorDoc } from '../utils/anonymity.js';

const router = Router();

const createResourceSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(180),
  description: z.string().trim().min(10, 'Description is required').max(2500),
  courseName: z.string().trim().min(2, 'Course name is required').max(140),
  courseCode: z.string().trim().min(2, 'Course code is required').max(30),
  department: z.string().trim().min(2, 'Department is required').max(120),
  semester: z.string().trim().min(1, 'Semester is required').max(40),
  resourceType: z.enum([
    'Assignment',
    'Past Paper',
    'Lecture Notes',
    'Presentation',
    'Study Guide',
    'Lab Manual',
    'Course Material',
    'Other',
  ]),
  fileUrl: z.string().min(1, 'Uploaded file URL is required'),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().nonnegative(),
  tags: z.array(z.string().trim().max(40)).max(10).optional(),
  isAnonymous: z.boolean().optional(),
  integrityConfirmed: z.boolean().refine((v) => v === true, {
    message: 'You must confirm academic integrity guidelines before sharing.',
  }),
});

function serializeResource(
  doc: IResource | Record<string, unknown>,
  viewerId?: string | null
) {
  const raw = doc as unknown as {
    _id: unknown;
    title: string;
    description: string;
    courseName: string;
    courseCode: string;
    department: string;
    university: string;
    semester: string;
    resourceType: string;
    fileUrl: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    tags: string[];
    isAnonymous: boolean;
    author: RawAuthorDoc;
    downloadsCount: number;
    helpfulVoters?: unknown[];
    createdAt: Date;
    updatedAt: Date;
  };

  return {
    _id: String(raw._id),
    title: raw.title,
    description: raw.description,
    courseName: raw.courseName,
    courseCode: raw.courseCode,
    department: raw.department,
    university: raw.university,
    semester: raw.semester,
    resourceType: raw.resourceType,
    fileUrl: raw.fileUrl,
    originalName: raw.originalName,
    mimeType: raw.mimeType,
    sizeBytes: raw.sizeBytes,
    tags: raw.tags || [],
    isAnonymous: raw.isAnonymous,
    isMine: isRecordOwner(raw.author, viewerId),
    author: sanitizeAuthor(raw.author, raw.isAnonymous, 'Anonymous Contributor'),
    downloadsCount: raw.downloadsCount || 0,
    helpfulCount: raw.helpfulVoters?.length || 0,
    hasVotedHelpful: viewerId
      ? (raw.helpfulVoters || []).some((v) => String(v) === viewerId)
      : false,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      resourceType,
      department,
      courseCode,
      semester,
      search,
      sort = 'newest',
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
    if (department && department !== 'all') {
      filter.department = { $regex: department.trim(), $options: 'i' };
    }
    if (courseCode) filter.courseCode = { $regex: courseCode.trim(), $options: 'i' };
    if (semester && semester !== 'all') {
      filter.semester = { $regex: semester.trim(), $options: 'i' };
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: rx },
        { description: rx },
        { courseName: rx },
        { courseCode: rx },
        { department: rx },
        { tags: rx },
      ];
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'popular'
        ? { downloadsCount: -1, createdAt: -1 }
        : { createdAt: -1 };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

    const [resources, total] = await Promise.all([
      Resource.find(filter)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .sort(sortSpec)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Resource.countDocuments(filter),
    ]);

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: {
        resources: resources.map((r) => serializeResource(r, viewerId)),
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

router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createResourceSchema.parse(req.body);
    const created = await Resource.create({
      title: data.title,
      description: data.description,
      courseName: data.courseName,
      courseCode: data.courseCode.toUpperCase(),
      department: data.department,
      university: req.user!.university,
      semester: data.semester,
      resourceType: data.resourceType,
      fileUrl: data.fileUrl,
      originalName: data.originalName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      tags: data.tags || [data.courseCode.toUpperCase(), data.resourceType],
      isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
      author: req.user!._id,
      integrityConfirmed: data.integrityConfirmed,
    });

    await User.findByIdAndUpdate(req.user!._id, {
      $inc: { 'stats.resourcesShared': 1 },
    });

    const populated = await Resource.findById(created._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { resource: serializeResource(populated!, String(req.user!._id)) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/download', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resource = await Resource.findOneAndUpdate(
      { _id: req.params.id, isRemoved: false },
      { $inc: { downloadsCount: 1 } },
      { new: true }
    )
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource not found.');

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: { resource: serializeResource(resource, viewerId) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/helpful', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resource = await Resource.findOne({ _id: req.params.id, isRemoved: false });
    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource not found.');

    const userIdStr = String(req.user!._id);
    const idx = resource.helpfulVoters.findIndex((id) => String(id) === userIdStr);
    if (idx >= 0) {
      resource.helpfulVoters.splice(idx, 1);
    } else {
      resource.helpfulVoters.push(req.user!._id);
      await User.findByIdAndUpdate(resource.author, { $inc: { 'stats.helpfulCount': 1 } });
    }

    await resource.save();
    const populated = await Resource.findById(resource._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.json({
      success: true,
      data: { resource: serializeResource(populated!, userIdStr) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resource = await Resource.findOne({ _id: req.params.id, isRemoved: false });
    if (!resource) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource not found.');

    if (String(resource.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete resources you uploaded.');
    }

    await resource.deleteOne();
    res.json({ success: true, data: { message: 'Resource deleted.' } });
  } catch (err) {
    next(err);
  }
});

export default router;
