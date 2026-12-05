import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { CommunityPost, type ICommunityPost } from '../models/CommunityPost.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { isRecordOwner, sanitizeAuthor, type RawAuthorDoc } from '../utils/anonymity.js';
import { createAndEmitNotification } from '../utils/notifications.js';

const router = Router();

const categories = [
  'Lost & Found',
  'Academic Help',
  'Assignments',
  'Past Papers',
  'Notes & Resources',
  'General Discussion',
  'Student Announcements',
] as const;

const createPostSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(180),
  content: z.string().trim().min(5, 'Post content is required').max(5000),
  category: z.enum(categories),
  tags: z.array(z.string().trim().max(40)).max(8).optional(),
  attachmentUrl: z.string().nullable().optional(),
  attachmentName: z.string().nullable().optional(),
  sharedResourceId: z.string().nullable().optional(),
  isAnonymous: z.boolean().optional(),
});

const commentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
  isAnonymous: z.boolean().optional(),
});

function serializePost(
  doc: ICommunityPost | Record<string, unknown>,
  viewerId?: string | null,
  includeComments = true
) {
  const raw = doc as unknown as {
    _id: unknown;
    title: string;
    content: string;
    category: string;
    university: string;
    tags: string[];
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    sharedResourceId?: unknown;
    isAnonymous: boolean;
    author: RawAuthorDoc;
    likes?: unknown[];
    comments?: Array<{
      _id: unknown;
      author: RawAuthorDoc;
      isAnonymous: boolean;
      content: string;
      likes?: unknown[];
      replies?: Array<{
        _id: unknown;
        author: RawAuthorDoc;
        isAnonymous: boolean;
        content: string;
        createdAt: Date;
      }>;
      createdAt: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
  };

  const base = {
    _id: String(raw._id),
    title: raw.title,
    content: raw.content,
    category: raw.category,
    university: raw.university,
    tags: raw.tags || [],
    attachmentUrl: raw.attachmentUrl || null,
    attachmentName: raw.attachmentName || null,
    sharedResourceId: raw.sharedResourceId ? String(raw.sharedResourceId) : null,
    isAnonymous: raw.isAnonymous,
    isMine: isRecordOwner(raw.author, viewerId),
    author: sanitizeAuthor(raw.author, raw.isAnonymous, 'Anonymous Student'),
    likesCount: raw.likes?.length || 0,
    hasLiked: viewerId ? (raw.likes || []).some((id) => String(id) === viewerId) : false,
    commentsCount: raw.comments?.length || 0,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };

  if (!includeComments) return base;

  return {
    ...base,
    comments: (raw.comments || []).map((c) => ({
      _id: String(c._id),
      author: sanitizeAuthor(c.author, c.isAnonymous, 'Anonymous Student'),
      isAnonymous: c.isAnonymous,
      isMine: isRecordOwner(c.author, viewerId),
      content: c.content,
      likesCount: c.likes?.length || 0,
      replies: (c.replies || []).map((rep) => ({
        _id: String(rep._id),
        author: sanitizeAuthor(rep.author, rep.isAnonymous, 'Anonymous Student'),
        isAnonymous: rep.isAnonymous,
        isMine: isRecordOwner(rep.author, viewerId),
        content: rep.content,
        createdAt: rep.createdAt,
      })),
      createdAt: c.createdAt,
    })),
  };
}

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      category,
      search,
      page = '1',
      limit = '15',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = { isRemoved: false };
    if (req.user && req.user.role !== 'admin') {
      filter.university = req.user.university;
    } else if (req.query.university && typeof req.query.university === 'string') {
      filter.university = req.query.university.trim();
    }
    if (category && category !== 'all') filter.category = category;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { content: rx }, { tags: rx }];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 15));

    const [posts, total] = await Promise.all([
      CommunityPost.find(filter)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('comments.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('comments.replies.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      CommunityPost.countDocuments(filter),
    ]);

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: {
        posts: posts.map((p) => serializePost(p, viewerId, true)),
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
    const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false })
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.replies.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

    const viewerId = req.user ? String(req.user._id) : null;
    res.json({
      success: true,
      data: { post: serializePost(post, viewerId, true) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createPostSchema.parse(req.body);
    const created = await CommunityPost.create({
      title: data.title,
      content: data.content,
      category: data.category,
      university: req.user!.university,
      tags: data.tags || [],
      attachmentUrl: data.attachmentUrl || null,
      attachmentName: data.attachmentName || null,
      sharedResourceId: data.sharedResourceId || null,
      isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
      author: req.user!._id,
    });

    const populated = await CommunityPost.findById(created._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { post: serializePost(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createPostSchema.partial().parse(req.body);
    const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

    if (String(post.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only edit your own posts.');
    }

    if (data.title !== undefined) post.title = data.title;
    if (data.content !== undefined) post.content = data.content;
    if (data.category !== undefined) post.category = data.category;
    if (data.tags !== undefined) post.tags = data.tags;
    if (data.isAnonymous !== undefined) post.isAnonymous = data.isAnonymous;

    await post.save();
    const populated = await CommunityPost.findById(post._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.replies.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.json({
      success: true,
      data: { post: serializePost(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

    if (String(post.author) !== String(req.user!._id) && req.user!.role !== 'admin') {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own posts.');
    }

    await post.deleteOne();
    res.json({ success: true, data: { message: 'Community post deleted.' } });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/like', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

    const userIdStr = String(req.user!._id);
    const idx = post.likes.findIndex((id) => String(id) === userIdStr);
    if (idx >= 0) {
      post.likes.splice(idx, 1);
    } else {
      post.likes.push(req.user!._id);
    }

    await post.save();
    res.json({
      success: true,
      data: { likesCount: post.likes.length, hasLiked: idx < 0 },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = commentSchema.parse(req.body);
    const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

    post.comments.push({
      author: req.user!._id,
      isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
      content: data.content,
      likes: [],
      replies: [],
      createdAt: new Date(),
    } as never);

    await post.save();

    if (String(post.author) !== String(req.user!._id)) {
      await createAndEmitNotification({
        recipient: post.author,
        type: 'post_comment',
        title: 'New Comment on Your Post',
        body: `Someone commented on "${post.title}".`,
        link: `/community/${String(post._id)}`,
        metadata: { postId: String(post._id) },
      });
    }

    const populated = await CommunityPost.findById(post._id)
      .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .populate('comments.replies.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
      .lean();

    res.status(201).json({
      success: true,
      data: { post: serializePost(populated!, String(req.user!._id), true) },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/comments/:commentId/replies',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = commentSchema.parse(req.body);
      const post = await CommunityPost.findOne({ _id: req.params.id, isRemoved: false });
      if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Community post not found.');

    if (req.user && req.user.role !== 'admin' && post.university !== req.user.university) {
      throw new AppError(403, 'UNIVERSITY_POOL_RESTRICTED', 'This post belongs to a different university portal pool.');
    }

      const comment = post.comments.find((c) => String(c._id) === req.params.commentId);
      if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found.');

      comment.replies.push({
        author: req.user!._id,
        isAnonymous: data.isAnonymous ?? req.user!.defaultAnonymousMode,
        content: data.content,
        createdAt: new Date(),
      } as never);

      await post.save();

      if (String(comment.author) !== String(req.user!._id)) {
        await createAndEmitNotification({
          recipient: comment.author,
          type: 'post_comment',
          title: 'New Reply to Your Comment',
          body: `Someone replied to your comment on "${post.title}".`,
          link: `/community/${String(post._id)}`,
          metadata: { postId: String(post._id) },
        });
      }

      const populated = await CommunityPost.findById(post._id)
        .populate('author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('comments.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .populate('comments.replies.author', 'name university department degreeProgram semester avatarUrl isEmailVerified privacy')
        .lean();

      res.status(201).json({
        success: true,
        data: { post: serializePost(populated!, String(req.user!._id), true) },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
