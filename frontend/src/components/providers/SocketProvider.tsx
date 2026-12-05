'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';
import { apiRequest } from '@/lib/api';
import type { NotificationItem } from '@/lib/types';

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  refreshCounts: () => Promise<void>;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
  unreadNotifications: 0,
  unreadMessages: 0,
  refreshCounts: async () => {},
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, socketToken } = useAuth();
  const { toast } = useToast();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const refreshCounts = async () => {
    if (!user) {
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }
    try {
      const [notifRes, convRes] = await Promise.all([
        apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
        apiRequest<{ unreadTotal: number }>('/messages/conversations'),
      ]);
      setUnreadNotifications(notifRes.unreadCount || 0);
      setUnreadMessages(convRes.unreadTotal || 0);
    } catch {
      // Ignore transient errors
    }
  };

  useEffect(() => {
    if (!user) {
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }

    refreshCounts();

    const isVercelHost =
      typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
    const explicitSocketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;

    if (isVercelHost && !explicitSocketUrl) {
      const interval = setInterval(refreshCounts, 8000);
      return () => clearInterval(interval);
    }

    const socketUrl =
      explicitSocketUrl ||
      (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
        ? window.location.origin
        : 'http://localhost:5000');
    const s = io(socketUrl, {
      withCredentials: true,
      auth: socketToken ? { token: socketToken } : undefined,
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('notification:new', (notif: NotificationItem) => {
      setUnreadNotifications((c) => c + 1);
      toast({
        variant: 'info',
        title: notif.title,
        description: notif.body,
      });
    });

    s.on('message:new', () => {
      setUnreadMessages((c) => c + 1);
    });

    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, socketToken]);

  return (
    <SocketContext.Provider
      value={{ socket, connected, unreadNotifications, unreadMessages, refreshCounts }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
