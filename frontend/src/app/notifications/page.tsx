'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useSocket } from '@/components/providers/SocketProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime } from '@/lib/utils';
import type { NotificationItem } from '@/lib/types';

export default function NotificationsPage() {
  const { user } = useAuth();
  const { refreshCounts } = useSocket();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ notifications: NotificationItem[] }>('/notifications');
      setNotifications(data.notifications);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    refreshCounts();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    refreshCounts();
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Notifications
            </h1>
            <p className="text-sm text-slate-500">
              Real-time alerts for academic replies, resource uploads, comments, and item matches.
            </p>
          </div>
          {user && notifications.some((n) => !n.isRead) && (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </Button>
          )}
        </div>

        {!user ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="Sign in to view your notifications"
            description="Receive instant updates when someone answers your academic request or matches a lost item."
            action={
              <Link href="/login">
                <Button>Sign In</Button>
              </Link>
            }
          />
        ) : loading ? (
          <div className="surface-card p-8 text-center text-sm text-slate-500">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="You're all caught up"
            description="New replies, matches, and messages will appear here in real time."
          />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <Link
                key={n._id}
                href={n.link}
                onClick={() => {
                  if (!n.isRead) markRead(n._id);
                }}
                className={`block rounded-2xl border p-4 transition-all ${
                  n.isRead
                    ? 'border-slate-200/80 bg-white hover:border-indigo-200'
                    : 'border-indigo-200 bg-indigo-50/50 shadow-soft'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                      <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
