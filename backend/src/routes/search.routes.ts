import { Router, type Request, type Response, type NextFunction } from 'express';
import { LostFoundItem } from '../models/LostFoundItem.js';
import { AcademicRequest } from '../models/AcademicRequest.js';
import { Resource } from '../models/Resource.js';
import { CommunityPost } from '../models/CommunityPost.js';
import { optionalAuth } from '../middleware/auth.js';
import { sanitizeAuthor, type RawAuthorDoc } from '../utils/anonymity.js';

const router = Router();

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      q = '',
      scope = 'all',
      category,
      department,
      courseCode,
      semester,
      status,
      dateFrom,
    } = req.query as Record<string, string | undefined>;

    const queryStr = q.trim();
    const rx = queryStr
      ? new RegExp(queryStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      : null;

    const dateFilter =
      dateFrom && !Number.isNaN(Date.parse(dateFrom))
        ? { $gte: new Date(dateFrom) }
        : undefined;

    const runLostFound = scope === 'all' || scope === 'lost-found';
    const runAcademic = scope === 'all' || scope === 'academic';
    const runResources = scope === 'all' || scope === 'resources';
    const runCommunity = scope === 'all' || scope === 'community';

    const lfFilter: Record<string, unknown> = { isRemoved: false, approvalStatus: 'approved' };
    const acFilter: Record<string, unknown> = { isRemoved: false };
    const resFilter: Record<string, unknown> = { isRemoved: false };
    const postFilter: Record<string, unknown> = { isRemoved: false };

    if (req.user && req.user.role !== 'admin') {
      lfFilter.university = req.user.university;
      acFilter.university = req.user.university;
      resFilter.university = req.user.university;
      postFilter.university = req.user.university;
    }

    if (rx) lfFilter.$or = [{ title: rx }, { description: rx }, { location: rx }];
    if (category && category !== 'all') lfFilter.category = category;
    if (status && status !== 'all') lfFilter.status = status;
    if (dateFilter) lfFilter.dateOccurred = dateFilter;

    if (rx) {
      acFilter.$or = [
        { title: rx },
        { courseName: rx },
        { courseCode: rx },
        { department: rx },
        { description: rx },
      ];
    }
    if (department && department !== 'all') acFilter.department = new RegExp(department, 'i');
    if (courseCode) acFilter.courseCode = new RegExp(courseCode, 'i');
    if (semester && semester !== 'all') acFilter.semester = new RegExp(semester, 'i');
    if (status && status !== 'all') acFilter.status = status;

    if (rx) {
      resFilter.$or = [
        { title: rx },
        { description: rx },
        { courseName: rx },
        { courseCode: rx },
        { department: rx },
        { tags: rx },
      ];
    }
    if (department && department !== 'all') resFilter.department = new RegExp(department, 'i');
    if (courseCode) resFilter.courseCode = new RegExp(courseCode, 'i');
    if (semester && semester !== 'all') resFilter.semester = new RegExp(semester, 'i');

    if (rx) postFilter.$or = [{ title: rx }, { content: rx }, { tags: rx }];
    if (category && category !== 'all') postFilter.category = category;
    if (dateFilter) postFilter.createdAt = dateFilter;

    const [lostFound, academicRequests, resources, communityPosts] = await Promise.all([
      runLostFound
        ? LostFoundItem.find(lfFilter)
            .populate('author', 'name university department avatarUrl isEmailVerified privacy')
            .sort({ createdAt: -1 })
            .limit(8)
            .lean()
        : [],
      runAcademic
        ? AcademicRequest.find(acFilter)
            .populate('author', 'name university department avatarUrl isEmailVerified privacy')
            .sort({ createdAt: -1 })
            .limit(8)
            .lean()
        : [],
      runResources
        ? Resource.find(resFilter)
            .populate('author', 'name university department avatarUrl isEmailVerified privacy')
            .sort({ downloadsCount: -1, createdAt: -1 })
            .limit(8)
            .lean()
        : [],
      runCommunity
        ? CommunityPost.find(postFilter)
            .populate('author', 'name university department avatarUrl isEmailVerified privacy')
            .sort({ createdAt: -1 })
            .limit(8)
            .lean()
        : [],
    ]);

    res.json({
      success: true,
      data: {
        lostFound: lostFound.map((item) => ({
          ...item,
          _id: String(item._id),
          author: sanitizeAuthor(item.author as unknown as RawAuthorDoc, item.isAnonymous),
        })),
        academicRequests: academicRequests.map((reqDoc) => ({
          ...reqDoc,
          _id: String(reqDoc._id),
          author: sanitizeAuthor(reqDoc.author as unknown as RawAuthorDoc, reqDoc.isAnonymous),
        })),
        resources: resources.map((r) => ({
          ...r,
          _id: String(r._id),
          author: sanitizeAuthor(r.author as unknown as RawAuthorDoc, r.isAnonymous),
        })),
        communityPosts: communityPosts.map((p) => ({
          ...p,
          _id: String(p._id),
          author: sanitizeAuthor(p.author as unknown as RawAuthorDoc, p.isAnonymous),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
