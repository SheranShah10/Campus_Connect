import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UniversityDomain } from '../models/UniversityDomain.js';
import { LostFoundItem } from '../models/LostFoundItem.js';
import { AcademicRequest } from '../models/AcademicRequest.js';
import { Resource } from '../models/Resource.js';
import { CommunityPost } from '../models/CommunityPost.js';
import { Report } from '../models/Report.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createAndEmitNotification } from '../utils/notifications.js';
import { detectPotentialLostFoundMatches } from '../utils/matching.js';

const router = Router();

router.use(requireAuth, requireAdmin);

async function logAdminAction(params: {
  actorId: unknown;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  metadata?: Record<string, unknown>;
}) {
  await AuditLog.create({
    actor: params.actorId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    reason: params.reason,
    metadata: params.metadata || {},
  });
}

router.get('/analytics', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalStudents,
      verifiedStudents,
      totalLostItems,
      totalFoundItems,
      totalRecoveredItems,
      totalAcademicRequests,
      totalFulfilledRequests,
      totalResourcesShared,
      totalCommunityPosts,
      pendingReports,
      pendingLostFoundApprovals,
      lfCategories,
      communityCategories,
      academicCategories,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', isEmailVerified: true }),
      LostFoundItem.countDocuments({ type: 'lost', isRemoved: false }),
      LostFoundItem.countDocuments({ type: 'found', isRemoved: false }),
      LostFoundItem.countDocuments({ status: 'Returned', isRemoved: false }),
      AcademicRequest.countDocuments({ isRemoved: false }),
      AcademicRequest.countDocuments({ status: 'Fulfilled', isRemoved: false }),
      Resource.countDocuments({ isRemoved: false }),
      CommunityPost.countDocuments({ isRemoved: false }),
      Report.countDocuments({ status: 'pending' }),
      LostFoundItem.countDocuments({ approvalStatus: 'pending', isRemoved: false }),
      LostFoundItem.aggregate([
        { $match: { isRemoved: false } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      CommunityPost.aggregate([
        { $match: { isRemoved: false } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      AcademicRequest.aggregate([
        { $match: { isRemoved: false } },
        { $group: { _id: '$resourceType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const categoryMap = new Map<string, number>();
    for (const row of [...lfCategories, ...communityCategories, ...academicCategories]) {
      const key = String(row._id || 'Other');
      categoryMap.set(key, (categoryMap.get(key) || 0) + Number(row.count || 0));
    }
    const mostActiveCategories = Array.from(categoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    res.json({
      success: true,
      data: {
        analytics: {
          totalStudents,
          verifiedStudents,
          totalLostItems,
          totalFoundItems,
          totalRecoveredItems,
          totalAcademicRequests,
          totalFulfilledRequests,
          totalResourcesShared,
          totalCommunityPosts,
          pendingReports,
          pendingLostFoundApprovals,
          mostActiveCategories,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { search, status, verified } = req.query as Record<string, string | undefined>;
    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') filter.status = status;
    if (verified === 'true') filter.isEmailVerified = true;
    if (verified === 'false') filter.isEmailVerified = false;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { university: rx }, { department: rx }];
    }

    const users = await User.find(filter)
      .select('-passwordHash -emailVerificationTokenHash')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = z
      .object({
        status: z.enum(['active', 'suspended', 'banned']).optional(),
        statusReason: z.string().max(300).optional(),
        isEmailVerified: z.boolean().optional(),
        role: z.enum(['student', 'admin']).optional(),
        reason: z.string().max(300).optional(),
      })
      .parse(req.body);

    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    if (String(user._id) === String(req.user!._id) && data.status && data.status !== 'active') {
      throw new AppError(400, 'SELF_ACTION', 'You cannot suspend or ban your own account.');
    }

    if (data.status !== undefined) user.status = data.status;
    if (data.statusReason !== undefined) user.statusReason = data.statusReason;
    if (data.isEmailVerified !== undefined) user.isEmailVerified = data.isEmailVerified;
    if (data.role !== undefined) user.role = data.role;

    await user.save();

    await logAdminAction({
      actorId: req.user!._id,
      action: 'UPDATE_USER_ACCOUNT',
      targetType: 'user',
      targetId: String(user._id),
      reason: data.reason || data.statusReason || 'Admin account management',
      metadata: {
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        role: user.role,
      },
    });

    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
});

router.get('/domains', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const domains = await UniversityDomain.find().sort({ universityName: 1 }).lean();
    res.json({ success: true, data: { domains } });
  } catch (err) {
    next(err);
  }
});

router.post('/domains', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = z
      .object({
        domain: z.string().trim().min(3).toLowerCase(),
        universityName: z.string().trim().min(2),
      })
      .parse(req.body);

    const existing = await UniversityDomain.findOne({ domain: data.domain });
    if (existing) {
      throw new AppError(409, 'DOMAIN_EXISTS', 'University domain is already registered.');
    }

    const created = await UniversityDomain.create({
      domain: data.domain,
      universityName: data.universityName,
      isActive: true,
      addedBy: req.user!._id,
    });

    await logAdminAction({
      actorId: req.user!._id,
      action: 'ADD_UNIVERSITY_DOMAIN',
      targetType: 'university-domain',
      targetId: String(created._id),
      reason: `Approved domain ${data.domain} for ${data.universityName}`,
    });

    res.status(201).json({ success: true, data: { domain: created } });
  } catch (err) {
    next(err);
  }
});

router.patch('/domains/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const domain = await UniversityDomain.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    );
    if (!domain) throw new AppError(404, 'NOT_FOUND', 'Domain not found.');

    await logAdminAction({
      actorId: req.user!._id,
      action: 'TOGGLE_UNIVERSITY_DOMAIN',
      targetType: 'university-domain',
      targetId: String(domain._id),
      reason: `Set ${domain.domain} active=${isActive}`,
    });

    res.json({ success: true, data: { domain } });
  } catch (err) {
    next(err);
  }
});

router.delete('/domains/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const domain = await UniversityDomain.findByIdAndDelete(req.params.id);
    if (!domain) throw new AppError(404, 'NOT_FOUND', 'Domain not found.');

    await logAdminAction({
      actorId: req.user!._id,
      action: 'DELETE_UNIVERSITY_DOMAIN',
      targetType: 'university-domain',
      targetId: String(req.params.id),
      reason: `Removed domain ${domain.domain}`,
    });

    res.json({ success: true, data: { message: 'Domain removed.' } });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') filter.status = status;

    const reports = await Report.find(filter)
      .populate('reporter', 'name email university')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
});

router.patch('/reports/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = z
      .object({
        status: z.enum(['pending', 'reviewed', 'resolved', 'dismissed']),
        resolutionNotes: z.string().max(500).optional(),
        removeTargetContent: z.boolean().optional(),
      })
      .parse(req.body);

    const report = await Report.findById(req.params.id);
    if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');

    report.status = data.status;
    report.reviewedBy = req.user!._id;
    report.resolutionNotes = data.resolutionNotes || '';
    await report.save();

    if (data.removeTargetContent) {
      const reason = data.resolutionNotes || report.reason;
      let authorId: unknown = null;

      if (report.targetType === 'lost-found') {
        const doc = await LostFoundItem.findByIdAndUpdate(report.targetId, {
          isRemoved: true,
          removedReason: reason,
        });
        authorId = doc?.author;
      } else if (report.targetType === 'academic-request') {
        const doc = await AcademicRequest.findByIdAndUpdate(report.targetId, {
          isRemoved: true,
          removedReason: reason,
        });
        authorId = doc?.author;
      } else if (report.targetType === 'resource') {
        const doc = await Resource.findByIdAndUpdate(report.targetId, {
          isRemoved: true,
          removedReason: reason,
        });
        authorId = doc?.author;
      } else if (report.targetType === 'community-post') {
        const doc = await CommunityPost.findByIdAndUpdate(report.targetId, {
          isRemoved: true,
          removedReason: reason,
        });
        authorId = doc?.author;
      }

      if (authorId) {
        await createAndEmitNotification({
          recipient: String(authorId),
          type: 'moderation',
          title: 'Content Removed by Moderation',
          body: `Your ${report.targetType} content was removed: ${reason}`,
          link: '/notifications',
        });
      }
    }

    await logAdminAction({
      actorId: req.user!._id,
      action: data.removeTargetContent ? 'RESOLVE_REPORT_AND_REMOVE' : 'UPDATE_REPORT_STATUS',
      targetType: report.targetType,
      targetId: String(report.targetId),
      reason: data.resolutionNotes || report.reason,
      metadata: { reportId: String(report._id), status: data.status },
    });

    res.json({ success: true, data: { report } });
  } catch (err) {
    next(err);
  }
});

/**
 * Authorized, audited identity disclosure for severe abuse investigations involving
 * anonymous content. Requires explicit documented reason and logs an immutable AuditLog entry.
 */
router.post('/moderation/reveal-author', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = z
      .object({
        targetType: z.enum(['lost-found', 'academic-request', 'resource', 'community-post']),
        targetId: z.string().min(1),
        reason: z.string().trim().min(10, 'Documented moderation reason (min 10 chars) is required').max(500),
      })
      .parse(req.body);

    let authorId: unknown = null;
    if (data.targetType === 'lost-found') {
      authorId = (await LostFoundItem.findById(data.targetId).select('author'))?.author;
    } else if (data.targetType === 'academic-request') {
      authorId = (await AcademicRequest.findById(data.targetId).select('author'))?.author;
    } else if (data.targetType === 'resource') {
      authorId = (await Resource.findById(data.targetId).select('author'))?.author;
    } else if (data.targetType === 'community-post') {
      authorId = (await CommunityPost.findById(data.targetId).select('author'))?.author;
    }

    if (!authorId) {
      throw new AppError(404, 'TARGET_NOT_FOUND', 'Target content not found.');
    }

    const author = await User.findById(authorId)
      .select('name email university department status role')
      .lean();

    await logAdminAction({
      actorId: req.user!._id,
      action: 'AUDITED_IDENTITY_DISCLOSURE',
      targetType: data.targetType,
      targetId: data.targetId,
      reason: data.reason,
      metadata: { disclosedUserId: String(authorId) },
    });

    res.json({
      success: true,
      data: { author },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/lost-found', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const approvalStatus =
      typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
    const university =
      typeof req.query.university === 'string' ? req.query.university.trim() : undefined;

    const filter: Record<string, unknown> = { isRemoved: false };
    if (approvalStatus && approvalStatus !== 'all') filter.approvalStatus = approvalStatus;
    if (university && university !== 'all') filter.university = university;

    const items = await LostFoundItem.find(filter)
      .populate('author', 'name email phoneNumber university department')
      .sort({ approvalStatus: 1, createdAt: -1 })
      .limit(150)
      .lean();

    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
});

router.patch('/lost-found/:id/approval', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = z
      .object({
        approvalStatus: z.enum(['approved', 'rejected']),
        rejectionReason: z.string().max(300).optional(),
      })
      .parse(req.body);

    const item = await LostFoundItem.findOne({ _id: req.params.id, isRemoved: false });
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Lost & Found item not found.');

    item.approvalStatus = data.approvalStatus;
    item.approvedBy = req.user!._id;
    item.approvedAt = new Date();
    item.rejectionReason = data.rejectionReason || '';
    await item.save();

    if (data.approvalStatus === 'approved') {
      detectPotentialLostFoundMatches(item).catch((e) =>
        console.error('[Matching] Error:', e)
      );
    }

    await createAndEmitNotification({
      recipient: item.author,
      type: 'lost_found_status',
      title:
        data.approvalStatus === 'approved'
          ? 'Lost & Found Post Approved'
          : 'Lost & Found Post Rejected',
      body:
        data.approvalStatus === 'approved'
          ? `Your ${item.type} report "${item.title}" is now live in ${item.university}.`
          : `Your ${item.type} report "${item.title}" was not approved: ${
              data.rejectionReason || 'Please review details.'
            }`,
      link: `/lost-found/${String(item._id)}`,
    });

    await logAdminAction({
      actorId: req.user!._id,
      action:
        data.approvalStatus === 'approved'
          ? 'APPROVE_LOST_FOUND'
          : 'REJECT_LOST_FOUND',
      targetType: 'lost-found',
      targetId: String(item._id),
      reason:
        data.rejectionReason ||
        `Admin ${data.approvalStatus} Lost & Found item (${item.title})`,
    });

    res.json({ success: true, data: { item } });
  } catch (err) {
    next(err);
  }
});

router.patch('/lost-found/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = z
      .object({ status: z.enum(['Lost', 'Found', 'Claimed', 'Returned']) })
      .parse(req.body);

    const item = await LostFoundItem.findByIdAndUpdate(
      req.params.id,
      {
        status,
        ...(status === 'Returned' ? { recoveredAt: new Date() } : {}),
      },
      { new: true }
    );
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Lost & Found item not found.');

    await logAdminAction({
      actorId: req.user!._id,
      action: 'UPDATE_LOST_FOUND_STATUS',
      targetType: 'lost-found',
      targetId: String(item._id),
      reason: `Admin changed status to ${status}`,
    });

    res.json({ success: true, data: { item } });
  } catch (err) {
    next(err);
  }
});

router.delete('/lost-found/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Removed by administrator';

    const item = await LostFoundItem.findByIdAndUpdate(
      req.params.id,
      { isRemoved: true, removedReason: reason },
      { new: true }
    );
    if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', 'Lost & Found item not found.');

    await createAndEmitNotification({
      recipient: item.author,
      type: 'moderation',
      title: 'Lost & Found Post Removed',
      body: `Your post "${item.title}" was removed by an administrator: ${reason}`,
      link: '/notifications',
    });

    await logAdminAction({
      actorId: req.user!._id,
      action: 'REMOVE_LOST_FOUND',
      targetType: 'lost-found',
      targetId: String(item._id),
      reason,
    });

    res.json({ success: true, data: { message: 'Lost & Found post removed.' } });
  } catch (err) {
    next(err);
  }
});

router.get('/community', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const posts = await CommunityPost.find({ isRemoved: false })
      .populate('author', 'name email phoneNumber university')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    res.json({ success: true, data: { posts } });
  } catch (err) {
    next(err);
  }
});

router.delete('/community/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Removed by administrator';

    const post = await CommunityPost.findByIdAndUpdate(
      req.params.id,
      { isRemoved: true, removedReason: reason },
      { new: true }
    );
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    await createAndEmitNotification({
      recipient: post.author,
      type: 'moderation',
      title: 'Community Post Removed',
      body: `Your post "${post.title}" was removed by an administrator: ${reason}`,
      link: '/notifications',
    });

    await logAdminAction({
      actorId: req.user!._id,
      action: 'REMOVE_COMMUNITY_POST',
      targetType: 'community-post',
      targetId: String(post._id),
      reason,
    });

    res.json({ success: true, data: { message: 'Community post removed.' } });
  } catch (err) {
    next(err);
  }
});

router.get('/academic-requests', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const requests = await AcademicRequest.find({ isRemoved: false })
      .populate('author', 'name email phoneNumber university')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    res.json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
});

router.delete('/academic-requests/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Removed by administrator';

    const request = await AcademicRequest.findByIdAndUpdate(
      req.params.id,
      { isRemoved: true, removedReason: reason },
      { new: true }
    );
    if (!request) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Academic request not found.');

    await createAndEmitNotification({
      recipient: request.author,
      type: 'moderation',
      title: 'Academic Request Removed',
      body: `Your request "${request.title}" was removed by an administrator: ${reason}`,
      link: '/notifications',
    });

    await logAdminAction({
      actorId: req.user!._id,
      action: 'REMOVE_ACADEMIC_REQUEST',
      targetType: 'academic-request',
      targetId: String(request._id),
      reason,
    });

    res.json({ success: true, data: { message: 'Academic request removed.' } });
  } catch (err) {
    next(err);
  }
});

router.get('/resources', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const resources = await Resource.find({ isRemoved: false })
      .populate('author', 'name email university')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: { resources } });
  } catch (err) {
    next(err);
  }
});

router.delete('/resources/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Removed by administrator';

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { isRemoved: true, removedReason: reason },
      { new: true }
    );
    if (!resource) throw new AppError(404, 'NOT_FOUND', 'Resource not found.');

    await logAdminAction({
      actorId: req.user!._id,
      action: 'REMOVE_RESOURCE',
      targetType: 'resource',
      targetId: String(resource._id),
      reason,
    });

    res.json({ success: true, data: { message: 'Resource removed.' } });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const logs = await AuditLog.find()
      .populate('actor', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
});

export default router;
