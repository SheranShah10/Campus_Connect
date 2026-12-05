import { Router, type Request, type Response, type NextFunction } from 'express';
import { Notification } from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notifications = await Notification.find({ recipient: req.user!._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      data: { notifications, unreadCount },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user!._id },
      { isRead: true }
    );
    res.json({ success: true, data: { message: 'Notification marked as read.' } });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateMany(
      { recipient: req.user!._id, isRead: false },
      { isRead: true }
    );
    res.json({ success: true, data: { message: 'All notifications marked as read.' } });
  } catch (err) {
    next(err);
  }
});

export default router;
