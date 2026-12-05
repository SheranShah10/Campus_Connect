import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, type IUser } from '../models/User.js';
import { UniversityDomain } from '../models/UniversityDomain.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  generateVerificationToken,
  hashVerificationToken,
  isApprovedUniversityEmail,
  sendVerificationEmail,
} from '../utils/email.js';
import { env } from '../config/env.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid university email is required').toLowerCase(),
  phoneNumber: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required')
    .max(30, 'Phone number is too long')
    .regex(/^[+0-9()\s-]+$/, 'Phone number may only contain digits, +, -, spaces, or parentheses'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  university: z.string().trim().min(2, 'University name is required').max(150),
  department: z.string().trim().min(2, 'Department is required').max(120),
  degreeProgram: z.string().trim().min(2, 'Degree program is required').max(120),
  semester: z.string().trim().min(1, 'Semester is required').max(40),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

function formatUserProfile(user: IUser) {
  return {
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
  };
}

router.get('/domains', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const domains = await UniversityDomain.find({ isActive: true })
      .sort({ universityName: 1 })
      .select('domain universityName')
      .lean();
    res.json({
      success: true,
      data: {
        domains,
        allowStandardEduDomains: env.allowStandardEduDomains,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);

    const domainCheck = await isApprovedUniversityEmail(data.email);
    if (!domainCheck.allowed) {
      throw new AppError(
        400,
        'UNAPPROVED_EMAIL_DOMAIN',
        `Email domain "${domainCheck.domain}" is not an approved university domain. Use a .edu / .ac.* address or an admin-approved university domain.`
      );
    }

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const { rawToken, tokenHash, expiresAt } = generateVerificationToken();

    const user = await User.create({
      name: data.name,
      email: data.email,
      phoneNumber: data.phoneNumber,
      passwordHash,
      university: domainCheck.matchedUniversity || data.university,
      department: data.department,
      degreeProgram: data.degreeProgram,
      semester: data.semester,
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: expiresAt,
    });

    const emailResult = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      rawToken,
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      data: {
        user: formatUserProfile(user),
        token,
        ...(env.isDev && !emailResult.sentViaSmtp
          ? { devVerificationUrl: emailResult.verificationUrl }
          : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);

    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const matches = await bcrypt.compare(data.password, user.passwordHash);
    if (!matches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.status !== 'active') {
      throw new AppError(
        403,
        'ACCOUNT_RESTRICTED',
        `Your account has been ${user.status}. ${user.statusReason || ''}`.trim()
      );
    }

    user.lastActiveAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      data: {
        user: formatUserProfile(user),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  clearAuthCookie(res);
  res.json({ success: true, data: { message: 'Logged out successfully.' } });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  const token = signAuthToken(req.user!);
  res.json({
    success: true,
    data: { user: formatUserProfile(req.user!), token },
  });
});

router.post('/verify-email', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = z.string().min(10, 'Verification token is required').parse(req.body.token);
    const tokenHash = hashVerificationToken(token);

    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError(400, 'INVALID_VERIFICATION_TOKEN', 'Verification link is invalid or expired.');
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    res.json({
      success: true,
      data: {
        user: formatUserProfile(user),
        message: 'University email verified successfully.',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/resend-verification', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    if (user.isEmailVerified) {
      res.json({ success: true, data: { message: 'Email is already verified.' } });
      return;
    }

    const { rawToken, tokenHash, expiresAt } = generateVerificationToken();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpires = expiresAt;
    await user.save();

    const emailResult = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      rawToken,
    });

    res.json({
      success: true,
      data: {
        message: 'Verification email dispatched.',
        ...(env.isDev && !emailResult.sentViaSmtp
          ? { devVerificationUrl: emailResult.verificationUrl }
          : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.user!._id).select('+passwordHash');
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found.');

    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(data.newPassword, 12);
    await user.save();

    res.json({
      success: true,
      data: { message: 'Password updated successfully.' },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
