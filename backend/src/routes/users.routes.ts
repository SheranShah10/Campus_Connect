import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { LostFoundItem } from '../models/LostFoundItem.js';
import { AcademicRequest } from '../models/AcademicRequest.js';
import { Resource } from '../models/Resource.js';
import { CommunityPost } from '../models/CommunityPost.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phoneNumber: z
    .string()
    .trim()
    .min(7)
    .max(30)
    .regex(/^[+0-9()\s-]+$/)
    .optional(),
  university: z.string().trim().min(2).max(150).optional(),
  department: z.string().trim().min(2).max(120).optional(),
  degreeProgram: z.string().trim().min(2).max(120).optional(),
  semester: z.string().trim().min(1).max(40).optional(),
  bio: z.string().trim().max(500).optional(),
  avatarUrl: z.string().trim().nullable().optional(),
  defaultAnonymousMode: z.boolean().optional(),
  privacy: z
    .object({
      showEmail: z.boolean().optional(),
      showPhoneNumber: z.boolean().optional(),
      showSemester: z.boolean().optional(),
      showDepartment: z.boolean().optional(),
    })
    .optional(),
  notificationPrefs: z
    .object({
      academicResponses: z.boolean().optional(),
      postComments: z.boolean().optional(),
      lostFoundMatches: z.boolean().optional(),
      messages: z.boolean().optional(),
    })
    .optional(),
});

router.patch('/profile', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const user = req.user!;

    if (data.name !== undefined) user.name = data.name;
    if (data.phoneNumber !== undefined) user.phoneNumber = data.phoneNumber;
    if (data.university !== undefined) user.university = data.university;
    if (data.department !== undefined) user.department = data.department;
    if (data.degreeProgram !== undefined) user.degreeProgram = data.degreeProgram;
    if (data.semester !== undefined) user.semester = data.semester;
    if (data.bio !== undefined) user.bio = data.bio;
    if (data.avatarUrl !== undefined) user.avatarUrl = data.avatarUrl;
    if (data.defaultAnonymousMode !== undefined) {
      user.defaultAnonymousMode = data.defaultAnonymousMode;
    }
    if (data.privacy) {
      user.privacy = { ...user.privacy, ...data.privacy };
    }
    if (data.notificationPrefs) {
      user.notificationPrefs = { ...user.notificationPrefs, ...data.notificationPrefs };
    }

    await user.save();

    res.json({
      success: true,
      data: {
        user: {
          _id: String(user._id),
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          university: user.university,
          department: user.department,
          degreeProgram: user.degreeProgram,
          semester: user.semester,
          bio: user.bio,
          avatarUrl: user.avatarUrl,
          role: user.role,
          status: user.status,
          isEmailVerified: user.isEmailVerified,
          defaultAnonymousMode: user.defaultAnonymousMode,
          privacy: user.privacy,
          notificationPrefs: user.notificationPrefs,
          stats: user.stats,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/my-posts', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!._id;

    const [lostFound, academicRequests, resources, communityPosts] = await Promise.all([
      LostFoundItem.find({ author: userId, isRemoved: false }).sort({ createdAt: -1 }).lean(),
      AcademicRequest.find({ author: userId, isRemoved: false }).sort({ createdAt: -1 }).lean(),
      Resource.find({ author: userId, isRemoved: false }).sort({ createdAt: -1 }).lean(),
      CommunityPost.find({ author: userId, isRemoved: false }).sort({ createdAt: -1 }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        lostFound,
        academicRequests,
        resources,
        communityPosts,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user || user.status !== 'active') {
      throw new AppError(404, 'USER_NOT_FOUND', 'Student profile not found.');
    }

    res.json({
      success: true,
      data: {
        profile: {
          _id: String(user._id),
          name: user.name,
          university: user.university,
          department: user.privacy?.showDepartment === false ? null : user.department,
          degreeProgram: user.degreeProgram,
          semester: user.privacy?.showSemester === false ? null : user.semester,
          email: user.privacy?.showEmail ? user.email : null,
          phoneNumber: user.privacy?.showPhoneNumber ? user.phoneNumber : null,
          bio: user.bio,
          avatarUrl: user.avatarUrl,
          isEmailVerified: user.isEmailVerified,
          stats: user.stats,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
