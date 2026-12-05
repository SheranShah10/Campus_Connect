'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PackageSearch,
  Sparkles,
  FileQuestion,
  BookOpen,
  Upload,
  Search,
  ArrowRight,
  MapPin,
  Download,
  Heart,
  MessageSquare,
  Bell,
  GraduationCap,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiRequest } from '@/lib/api';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { UserBadge } from '@/components/ui/UserBadge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { GlobalSearchModal } from '@/components/ui/GlobalSearchModal';
import { formatRelativeTime } from '@/lib/utils';
import type {
  AcademicRequestItem,
  CommunityPostItem,
  LostFoundItem,
  NotificationItem,
  SharedResource,
} from '@/lib/types';

export default function DashboardPage() {
  const { user } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lostFound, setLostFound] = useState<LostFoundItem[]>([]);
  const [academic, setAcademic] = useState<AcademicRequestItem[]>([]);
  const [resources, setResources] = useState<SharedResource[]>([]);
  const [posts, setPosts] = useState<CommunityPostItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [lfRes, acRes, resRes, postRes] = await Promise.all([
          apiRequest<{ items: LostFoundItem[] }>('/lost-found?limit=4'),
          apiRequest<{ requests: AcademicRequestItem[] }>('/academic-requests?limit=4'),
          apiRequest<{ resources: SharedResource[] }>('/resources?sort=popular&limit=4'),
          apiRequest<{ posts: CommunityPostItem[] }>('/community?limit=4'),
        ]);
        if (!active) return;
        setLostFound(lfRes.items);
        setAcademic(acRes.requests);
        setResources(resRes.resources);
        setPosts(postRes.posts);

        if (user) {
          const notifRes = await apiRequest<{ notifications: NotificationItem[] }>(
            '/notifications'
          );
          if (active) setNotifications(notifRes.notifications.slice(0, 4));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const quickActions = [
    {
      label: 'Report Lost Item',
      href: '/lost-found?new=lost',
      icon: PackageSearch,
      color: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
    },
    {
      label: 'Report Found Item',
      href: '/lost-found?new=found',
      icon: Sparkles,
      color: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
    },
    {
      label: 'Request Assignment',
      href: '/academic-help?new=Assignment',
      icon: FileQuestion,
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
    },
    {
      label: 'Request Past Paper',
      href: '/academic-help?new=Past+Paper',
      icon: GraduationCap,
      color: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
    },
    {
      label: 'Share Resource',
      href: '/resources?new=1',
      icon: Upload,
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
    },
  ];

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Welcome Hero + Global Search */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-800 to-indigo-700 p-6 sm:p-8 text-white shadow-elevated">
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-200">
                {user ? `${user.university} • ${user.department}` : 'CampusConnect Community Hub'}
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
                {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome to CampusConnect'}
              </h1>
              <p className="mt-2 text-sm text-indigo-100/90 leading-relaxed">
                Search lost &amp; found items, request past papers or study guides, and connect
                with verified peers across your campus.
              </p>
            </div>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex w-full lg:w-80 items-center justify-between rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-indigo-100 backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search className="h-4 w-4 shrink-0" />
                <span>Global campus search...</span>
              </span>
              <kbd className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[10px] font-semibold">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Quick Action Buttons */}
          <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.label}
                  href={qa.href}
                  className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-xs font-semibold text-white backdrop-blur-sm transition-all hover:bg-white hover:text-navy-900"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{qa.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Main Bento Content Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 Columns */}
          <div className="space-y-6 lg:col-span-2">
            {/* Recent Lost & Found */}
            <section className="surface-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Recent Lost &amp; Found Reports
                  </h2>
                  <p className="text-xs text-slate-500">
                    Latest items reported across campus buildings
                  </p>
                </div>
                <Link
                  href="/lost-found"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <CardSkeleton />
                  <CardSkeleton />
                </div>
              ) : lostFound.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No approved Lost &amp; Found items in your university pool yet.{' '}
                  <Link href="/lost-found?new=lost" className="font-semibold text-indigo-700 hover:underline">
                    Report the first item
                  </Link>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {lostFound.map((item) => (
                    <Link
                      key={item._id}
                      href={`/lost-found/${item._id}`}
                      className="rounded-xl border border-slate-200/80 p-4 transition-all hover:border-indigo-200 hover:bg-indigo-50/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-2.5 line-clamp-1 text-sm font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {item.location}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Latest Academic Requests */}
            <section className="surface-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Latest Academic Requests</h2>
                  <p className="text-xs text-slate-500">
                    Help peers with study guides, past papers, and lab tips
                  </p>
                </div>
                <Link
                  href="/academic-help"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {loading ? (
                <div className="space-y-3">
                  <CardSkeleton />
                </div>
              ) : academic.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No academic requests in your university pool yet.{' '}
                  <Link href="/academic-help?new=Past+Paper" className="font-semibold text-indigo-700 hover:underline">
                    Ask for a past paper or study guide
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {academic.map((reqItem) => (
                    <Link
                      key={reqItem._id}
                      href={`/academic-help/${reqItem._id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-4 transition-all hover:border-indigo-200 hover:bg-indigo-50/20"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                            {reqItem.courseCode}
                          </span>
                          <Badge variant={statusBadgeVariant(reqItem.status)}>
                            {reqItem.status}
                          </Badge>
                          <span className="text-xs text-slate-500">{reqItem.resourceType}</span>
                        </div>
                        <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                          {reqItem.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {reqItem.department} • {reqItem.responsesCount} responses
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 hidden sm:block" />
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Community Posts */}
            <section className="surface-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Recent Community Posts</h2>
                  <p className="text-xs text-slate-500">
                    Campus discussions, announcements, and peer tips
                  </p>
                </div>
                <Link
                  href="/community"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                >
                  Open Feed <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {posts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No community posts in your university pool yet.{' '}
                  <Link href="/community" className="font-semibold text-indigo-700 hover:underline">
                    Start a discussion
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {posts.map((post) => (
                    <Link
                      key={post._id}
                      href={`/community/${post._id}`}
                      className="block rounded-xl border border-slate-200/80 p-4 transition-all hover:border-indigo-200 hover:bg-indigo-50/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <UserBadge author={post.author} compact />
                        <Badge variant="indigo">{post.category}</Badge>
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-slate-900">{post.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{post.content}</p>
                      <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5" /> {post.likesCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" /> {post.commentsCount}
                        </span>
                        <span>{formatRelativeTime(post.createdAt)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Sidebar Column */}
          <div className="space-y-6">
            {/* Trending Resources */}
            <section className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BookOpen className="h-4 w-4 text-indigo-600" /> Trending Resources
                </h2>
                <Link
                  href="/resources"
                  className="text-xs font-semibold text-indigo-700 hover:underline"
                >
                  Library
                </Link>
              </div>
              {resources.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No shared study resources in your university pool yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {resources.map((res) => (
                    <Link
                      key={res._id}
                      href={`/resources?search=${encodeURIComponent(res.courseCode)}`}
                      className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-indigo-700">
                          {res.courseCode}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Download className="h-3 w-3" /> {res.downloadsCount}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs font-bold text-slate-900">
                        {res.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{res.resourceType}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Notifications Widget */}
            <section className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Bell className="h-4 w-4 text-indigo-600" /> Recent Alerts
                </h2>
                <Link
                  href="/notifications"
                  className="text-xs font-semibold text-indigo-700 hover:underline"
                >
                  All alerts
                </Link>
              </div>
              {!user ? (
                <p className="text-xs text-slate-500">
                  Sign in to receive real-time alerts for Lost &amp; Found matches and study
                  replies.
                </p>
              ) : notifications.length === 0 ? (
                <p className="text-xs text-slate-500">You&apos;re all caught up!</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <Link
                      key={n._id}
                      href={n.link}
                      className={`block rounded-xl border p-3 transition-colors ${
                        n.isRead
                          ? 'border-slate-100 bg-white'
                          : 'border-indigo-200 bg-indigo-50/50'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{n.body}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </AppShell>
  );
}
