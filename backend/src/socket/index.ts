import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { setSocketServer } from '../utils/notifications.js';
import type { AuthPayload } from '../middleware/auth.js';

function parseCookieHeader(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.frontendUrl,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      let token =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : '';

      if (!token && socket.handshake.headers.cookie) {
        const parsed = parseCookieHeader(socket.handshake.headers.cookie);
        token = parsed[env.cookieName] || '';
      }

      if (!token) {
        return next(new Error('Authentication required for real-time connection.'));
      }

      const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
      socket.data.userId = decoded.sub;
      socket.data.role = decoded.role;
      next();
    } catch {
      next(new Error('Invalid socket authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      socket.join(`user:${userId}`);
    }

    socket.on('conversation:join', (conversationId: string) => {
      if (typeof conversationId === 'string' && conversationId.length > 0) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on('conversation:typing', (payload: { conversationId: string; isTyping: boolean }) => {
      if (payload?.conversationId) {
        socket.to(`conversation:${payload.conversationId}`).emit('conversation:typing', {
          conversationId: payload.conversationId,
          isTyping: Boolean(payload.isTyping),
        });
      }
    });
  });

  setSocketServer(io);
  return io;
}
