import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { Conversation, type IConversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { LostFoundItem } from '../models/LostFoundItem.js';
import { AcademicRequest } from '../models/AcademicRequest.js';
import { CommunityPost } from '../models/CommunityPost.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildAnonymousAlias } from '../utils/anonymity.js';
import { createAndEmitNotification, getSocketServer } from '../utils/notifications.js';

const router = Router();

const startConversationSchema = z.object({
  contextType: z.enum(['lost-found', 'academic-request', 'community-post', 'direct']),
  contextId: z.string().optional(),
  recipientUserId: z.string().optional(),
  senderIsAnonymous: z.boolean().optional(),
  initialMessage: z.string().trim().min(1).max(3000).optional(),
});

const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(3000),
});

function serializeConversation(
  conv: IConversation | Record<string, unknown>,
  viewerId: string
) {
  const raw = conv as unknown as {
    _id: unknown;
    participants: Array<{
      user: {
        _id: unknown;
        name: string;
        avatarUrl?: string | null;
        university?: string;
        department?: string;
      };
      isAnonymous: boolean;
      alias: string;
      unreadCount: number;
    }>;
    contextType: string;
    contextId?: unknown;
    contextTitle?: string;
    lastMessageText: string;
    lastMessageAt: Date;
    createdAt: Date;
  };

  const me = raw.participants.find((p) => String(p.user?._id || p.user) === viewerId);
  const other = raw.participants.find((p) => String(p.user?._id || p.user) !== viewerId);

  return {
    _id: String(raw._id),
    contextType: raw.contextType,
    contextId: raw.contextId ? String(raw.contextId) : null,
    contextTitle: raw.contextTitle || '',
    lastMessageText: raw.lastMessageText,
    lastMessageAt: raw.lastMessageAt,
    unreadCount: me?.unreadCount || 0,
    myRole: {
      isAnonymous: me?.isAnonymous || false,
      alias: me?.alias || 'You',
    },
    peer: other
      ? other.isAnonymous
        ? {
            _id: null,
            name: other.alias || 'Anonymous Student',
            avatarUrl: null,
            university: null,
            department: null,
            isAnonymous: true,
          }
        : {
            _id: other.user?._id ? String(other.user._id) : null,
            name: other.user?.name || other.alias,
            avatarUrl: other.user?.avatarUrl || null,
            university: other.user?.university || null,
            department: other.user?.department || null,
            isAnonymous: false,
          }
      : null,
  };
}

router.get('/conversations', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewerId = String(req.user!._id);
    const conversations = await Conversation.find({ 'participants.user': req.user!._id })
      .populate('participants.user', 'name avatarUrl university department')
      .sort({ lastMessageAt: -1 })
      .lean();

    const unreadTotal = conversations.reduce((acc, c) => {
      const me = c.participants.find((p) => String(p.user?._id || p.user) === viewerId);
      return acc + (me?.unreadCount || 0);
    }, 0);

    res.json({
      success: true,
      data: {
        conversations: conversations.map((c) => serializeConversation(c, viewerId)),
        unreadTotal,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/conversations', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = startConversationSchema.parse(req.body);
    const senderId = String(req.user!._id);

    let recipientId = data.recipientUserId || '';
    let recipientIsAnonymous = false;
    let contextTitle = '';

    if (data.contextType === 'lost-found' && data.contextId) {
      const item = await LostFoundItem.findById(data.contextId);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Lost & Found item not found.');
      recipientId = String(item.author);
      recipientIsAnonymous = item.isAnonymous;
      contextTitle = `Lost & Found: ${item.title}`;
    } else if (data.contextType === 'academic-request' && data.contextId) {
      const request = await AcademicRequest.findById(data.contextId);
      if (!request) throw new AppError(404, 'NOT_FOUND', 'Academic request not found.');
      recipientId = String(request.author);
      recipientIsAnonymous = request.isAnonymous;
      contextTitle = `Academic Help: ${request.title}`;
    } else if (data.contextType === 'community-post' && data.contextId) {
      const post = await CommunityPost.findById(data.contextId);
      if (!post) throw new AppError(404, 'NOT_FOUND', 'Community post not found.');
      recipientId = String(post.author);
      recipientIsAnonymous = post.isAnonymous;
      contextTitle = `Post: ${post.title}`;
    } else if (data.contextType === 'direct' && data.recipientUserId) {
      const peer = await User.findById(data.recipientUserId);
      if (!peer) throw new AppError(404, 'NOT_FOUND', 'User not found.');
      recipientId = String(peer._id);
      contextTitle = 'Direct Conversation';
    }

    if (!recipientId) {
      throw new AppError(400, 'MISSING_RECIPIENT', 'Could not resolve conversation recipient.');
    }

    if (recipientId === senderId) {
      throw new AppError(400, 'SELF_MESSAGE', 'You cannot start a conversation with yourself.');
    }

    const existing = await Conversation.findOne({
      contextType: data.contextType,
      contextId: data.contextId || null,
      'participants.user': { $all: [senderId, recipientId] },
    }).populate('participants.user', 'name avatarUrl university department');

    if (existing) {
      res.json({
        success: true,
        data: { conversation: serializeConversation(existing, senderId) },
      });
      return;
    }

    const recipientUser = await User.findById(recipientId).lean();
    if (!recipientUser) throw new AppError(404, 'NOT_FOUND', 'Recipient not found.');

    const senderIsAnonymous = data.senderIsAnonymous ?? req.user!.defaultAnonymousMode;
    const senderAlias = senderIsAnonymous
      ? buildAnonymousAlias(`${senderId}:${data.contextId || 'direct'}`, 'Anonymous Student')
      : req.user!.name;
    const recipientAlias = recipientIsAnonymous
      ? buildAnonymousAlias(`${recipientId}:${data.contextId || 'direct'}`, 'Anonymous Poster')
      : recipientUser.name;

    const conv = await Conversation.create({
      participants: [
        {
          user: req.user!._id,
          isAnonymous: senderIsAnonymous,
          alias: senderAlias,
          unreadCount: 0,
        },
        {
          user: recipientUser._id,
          isAnonymous: recipientIsAnonymous,
          alias: recipientAlias,
          unreadCount: data.initialMessage ? 1 : 0,
        },
      ],
      contextType: data.contextType,
      contextId: data.contextId || null,
      contextTitle,
      lastMessageText: data.initialMessage || '',
      lastMessageAt: new Date(),
    });

    if (data.initialMessage) {
      const msg = await Message.create({
        conversation: conv._id,
        sender: req.user!._id,
        senderIsAnonymous,
        senderAlias,
        body: data.initialMessage,
        readBy: [req.user!._id],
      });

      const io = getSocketServer();
      if (io) {
        io.to(`user:${recipientId}`).emit('message:new', {
          conversationId: String(conv._id),
          message: {
            _id: String(msg._id),
            conversation: String(conv._id),
            senderIsAnonymous: msg.senderIsAnonymous,
            senderAlias: msg.senderAlias,
            isMine: false,
            body: msg.body,
            createdAt: msg.createdAt,
          },
        });
      }

      await createAndEmitNotification({
        recipient: recipientUser._id,
        type: 'new_message',
        title: `New Message (${contextTitle || 'CampusConnect'})`,
        body: `${senderAlias}: ${data.initialMessage.slice(0, 90)}`,
        link: `/messages?conversation=${String(conv._id)}`,
        metadata: { conversationId: String(conv._id) },
      });
    }

    const populated = await Conversation.findById(conv._id)
      .populate('participants.user', 'name avatarUrl university department')
      .lean();

    res.status(201).json({
      success: true,
      data: { conversation: serializeConversation(populated!, senderId) },
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/conversations/:id/messages',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const viewerId = String(req.user!._id);
      const conv = await Conversation.findOne({
        _id: req.params.id,
        'participants.user': req.user!._id,
      });

      if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');

      // Reset unread count for current viewer
      const me = conv.participants.find((p) => String(p.user) === viewerId);
      if (me && me.unreadCount > 0) {
        me.unreadCount = 0;
        await conv.save();
      }

      const messages = await Message.find({ conversation: conv._id })
        .sort({ createdAt: 1 })
        .lean();

      res.json({
        success: true,
        data: {
          messages: messages.map((m) => ({
            _id: String(m._id),
            conversation: String(m.conversation),
            senderIsAnonymous: m.senderIsAnonymous,
            senderAlias: m.senderAlias,
            isMine: String(m.sender) === viewerId,
            body: m.body,
            createdAt: m.createdAt,
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/conversations/:id/messages',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = sendMessageSchema.parse(req.body);
      const viewerId = String(req.user!._id);

      const conv = await Conversation.findOne({
        _id: req.params.id,
        'participants.user': req.user!._id,
      });

      if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');

      const me = conv.participants.find((p) => String(p.user) === viewerId)!;
      const other = conv.participants.find((p) => String(p.user) !== viewerId);

      const msg = await Message.create({
        conversation: conv._id,
        sender: req.user!._id,
        senderIsAnonymous: me.isAnonymous,
        senderAlias: me.alias,
        body: data.body,
        readBy: [req.user!._id],
      });

      conv.lastMessageText = data.body;
      conv.lastMessageAt = new Date();
      me.unreadCount = 0;
      if (other) other.unreadCount += 1;
      await conv.save();

      const payload = {
        _id: String(msg._id),
        conversation: String(conv._id),
        senderIsAnonymous: msg.senderIsAnonymous,
        senderAlias: msg.senderAlias,
        body: msg.body,
        createdAt: msg.createdAt,
      };

      const io = getSocketServer();
      if (io && other) {
        io.to(`user:${String(other.user)}`).emit('message:new', {
          conversationId: String(conv._id),
          message: { ...payload, isMine: false },
        });
      }

      if (other) {
        await createAndEmitNotification({
          recipient: other.user,
          type: 'new_message',
          title: `Message from ${me.alias}`,
          body: data.body.slice(0, 100),
          link: `/messages?conversation=${String(conv._id)}`,
          metadata: { conversationId: String(conv._id) },
        });
      }

      res.status(201).json({
        success: true,
        data: { message: { ...payload, isMine: true } },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
