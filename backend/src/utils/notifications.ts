import type { Server as SocketIOServer } from 'socket.io';
import type { Types } from 'mongoose';
import { Notification, type NotificationType } from '../models/Notification.js';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer): void {
  ioInstance = io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export async function createAndEmitNotification(params: {
  recipient: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const notification = await Notification.create({
      recipient: params.recipient,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link,
      metadata: params.metadata || {},
    });

    if (ioInstance) {
      ioInstance
        .to(`user:${String(params.recipient)}`)
        .emit('notification:new', notification.toObject());
    }
  } catch (err) {
    console.error('[Notification] Failed to emit notification:', err);
  }
}
