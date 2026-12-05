'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Search,
  Heart,
  MessageSquare,
  Flag,
  Shield,
  Tag,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ReportModal } from '@/components/ui/ReportModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { UserBadge } from '@/components/ui/UserBadge';
import { COMMUNITY_CATEGORIES, formatRelativeTime } from '@/lib/utils';
import type { CommunityCategory, CommunityPostItem } from '@/lib/types';

export default function CommunityPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [posts, setPosts] = useState<CommunityPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reportTarget, setReportTarget] = useState<CommunityPostItem | null>(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'General Discussion' as CommunityCategory,
    tagsText: '',
    isAnonymous: false,
  });

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const data = await apiRequest<{ posts: CommunityPostItem[] }>(
        `/community?${params.toString()}`
      );
      setPosts(data.posts);
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    const t = setTimeout(fetchPosts, 200);
    return () => clearTimeout(t);
  }, [fetchPosts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: 'error', title: 'Please sign in to publish a post' });
      return;
    }
    setSubmitting(true);
    try {
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await apiRequest('/community', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          category: form.category,
          tags,
          isAnonymous: form.isAnonymous,
        }),
      });
      toast({ variant: 'success', title: 'Post published to community feed!' });
      setModalOpen(false);
      setForm({
        title: '',
        content: '',
        category: 'General Discussion',
        tagsText: '',
        isAnonymous: user.defaultAnonymousMode,
      });
      fetchPosts();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Unable to publish post',
        description: err instanceof ApiError ? err.message : 'Check required fields.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!user) {
      toast({ variant: 'error', title: 'Sign in to appreciate posts' });
      return;
    }
    const res = await apiRequest<{ likesCount: number; hasLiked: boolean }>(
      `/community/${postId}/like`,
      { method: 'POST' }
    );
    setPosts((prev) =>
      prev.map((p) =>
        p._id === postId
          ? { ...p, likesCount: res.likesCount, hasLiked: res.hasLiked }
          : p
      )
    );
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Student Community Feed
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Discuss campus life, share resources, ask questions, and support peers safely.
            </p>
          </div>
          <Button
            onClick={() => {
              setForm((f) => ({
                ...f,
                isAnonymous: user?.defaultAnonymousMode || false,
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Post
          </Button>
        </div>

        {/* Search & Category Pills */}
        <div className="surface-card p-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search community discussions, topics, tags..."
              className="input-field pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setCategory('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === 'all'
                  ? 'bg-navy-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {COMMUNITY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  category === cat
                    ? 'bg-navy-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Feed */}
        {loading ? (
          <div className="space-y-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : posts.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No posts in this category yet"
            description="Start a conversation or share helpful study resources with your campus."
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create First Post
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <article key={post._id} className="surface-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <UserBadge author={post.author} />
                  <div className="flex items-center gap-2">
                    <Badge variant="indigo">{post.category}</Badge>
                    <span className="text-xs text-slate-400">
                      {formatRelativeTime(post.createdAt)}
                    </span>
                    <button
                      onClick={() => setReportTarget(post)}
                      title="Report post"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <Link href={`/community/${post._id}`} className="block group">
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {post.title}
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-600 leading-relaxed line-clamp-4">
                    {post.content}
                  </p>
                </Link>

                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                      >
                        <Tag className="h-3 w-3 text-slate-400" /> {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleLike(post._id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                        post.hasLiked
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${post.hasLiked ? 'fill-rose-600' : ''}`}
                      />
                      {post.likesCount}
                    </button>

                    <Link
                      href={`/community/${post._id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {post.commentsCount} Comment{post.commentsCount === 1 ? '' : 's'}
                    </Link>
                  </div>

                  <Link
                    href={`/community/${post._id}`}
                    className="text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    Open thread →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Community Post"
        subtitle="Share announcements, study tips, or questions with your university community."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as CommunityCategory })
              }
              className="input-field"
            >
              {COMMUNITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Title
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Write a clear, descriptive headline..."
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Content
            </label>
            <textarea
              required
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Share details, tips, or discussion points..."
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tags (comma separated, optional)
            </label>
            <input
              value={form.tagsText}
              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
              placeholder="CS-301, Midterms, Library"
              className="input-field"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-navy-700" />
              <div>
                <span className="block text-xs font-bold text-slate-900">Post Anonymously</span>
                <span className="block text-[11px] text-slate-500">
                  Displayed as Anonymous Student
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={form.isAnonymous}
              onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Publish Post
            </Button>
          </div>
        </form>
      </Modal>

      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="community-post"
          targetId={reportTarget._id}
          targetTitle={reportTarget.title}
        />
      )}
    </AppShell>
  );
}
