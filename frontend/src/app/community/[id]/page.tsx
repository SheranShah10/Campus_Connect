'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Flag,
  Heart,
  Mail,
  MessageSquare,
  Reply,
  Shield,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ReportModal } from '@/components/ui/ReportModal';
import { UserBadge } from '@/components/ui/UserBadge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatRelativeTime } from '@/lib/utils';
import type { CommunityPostItem } from '@/lib/types';

export default function CommunityDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [post, setPost] = useState<CommunityPostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [commentAnon, setCommentAnon] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPost = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ post: CommunityPostItem }>(`/community/${id}`);
      setPost(data.post);
    } catch {
      setPost(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const handleLike = async () => {
    if (!user || !post) {
      router.push('/login');
      return;
    }
    const res = await apiRequest<{ likesCount: number; hasLiked: boolean }>(
      `/community/${post._id}/like`,
      { method: 'POST' }
    );
    setPost({ ...post, likesCount: res.likesCount, hasLiked: res.hasLiked });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !post) {
      router.push('/login');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest<{ post: CommunityPostItem }>(
        `/community/${post._id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ content: commentText, isAnonymous: commentAnon }),
        }
      );
      setPost(data.post);
      setCommentText('');
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Failed to comment',
        description: err instanceof ApiError ? err.message : 'Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReply = async (commentId: string) => {
    if (!user || !post || !replyText.trim()) return;
    try {
      const data = await apiRequest<{ post: CommunityPostItem }>(
        `/community/${post._id}/comments/${commentId}/replies`,
        {
          method: 'POST',
          body: JSON.stringify({ content: replyText, isAnonymous: commentAnon }),
        }
      );
      setPost(data.post);
      setReplyingTo(null);
      setReplyText('');
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Reply failed',
        description: err instanceof ApiError ? err.message : 'Please try again.',
      });
    }
  };

  const handleDelete = async () => {
    if (!post || !confirm('Delete this post permanently?')) return;
    await apiRequest(`/community/${post._id}`, { method: 'DELETE' });
    toast({ variant: 'success', title: 'Post deleted' });
    router.push('/community');
  };

  const handleMessageAuthor = async () => {
    if (!user || !post) {
      router.push('/login');
      return;
    }
    const data = await apiRequest<{ conversation: { _id: string } }>(
      '/messages/conversations',
      {
        method: 'POST',
        body: JSON.stringify({
          contextType: 'community-post',
          contextId: post._id,
          senderIsAnonymous: user.defaultAnonymousMode,
        }),
      }
    );
    router.push(`/messages?conversation=${data.conversation._id}`);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Community
        </Link>

        {loading ? (
          <CardSkeleton />
        ) : !post ? (
          <div className="surface-card p-10 text-center text-sm text-slate-500">
            Post not found.
          </div>
        ) : (
          <>
            <article className="surface-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <UserBadge author={post.author} />
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">{post.category}</Badge>
                  {!post.isMine && (
                    <>
                      <Button variant="outline" size="sm" onClick={handleMessageAuthor}>
                        <Mail className="h-3.5 w-3.5" /> Message
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
                        <Flag className="h-4 w-4 text-slate-400" />
                      </Button>
                    </>
                  )}
                  {post.isMine && (
                    <Button variant="danger" size="sm" onClick={handleDelete}>
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  )}
                </div>
              </div>

              <h1 className="text-2xl font-extrabold text-slate-900">{post.title}</h1>
              <p className="whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                {post.content}
              </p>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleLike}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      post.hasLiked
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${post.hasLiked ? 'fill-rose-600' : ''}`} />
                    {post.likesCount} Likes
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <MessageSquare className="h-4 w-4" /> {post.commentsCount} Comments
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {formatRelativeTime(post.createdAt)}
                </span>
              </div>
            </article>

            {/* Add Comment */}
            <form onSubmit={handleAddComment} className="surface-card p-5 space-y-3">
              <textarea
                required
                rows={2}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a helpful comment..."
                className="input-field"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={commentAnon}
                    onChange={(e) => setCommentAnon(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <Shield className="h-3.5 w-3.5 text-navy-700" /> Comment anonymously
                </label>
                <Button type="submit" size="sm" loading={submitting}>
                  Post Comment
                </Button>
              </div>
            </form>

            {/* Comments & Replies */}
            <div className="space-y-3">
              {(post.comments || []).map((c) => (
                <div key={c._id} className="surface-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <UserBadge author={c.author} compact />
                    <span className="text-xs text-slate-400">
                      {formatRelativeTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{c.content}</p>
                  <button
                    onClick={() => setReplyingTo(replyingTo === c._id ? null : c._id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    <Reply className="h-3.5 w-3.5" /> Reply
                  </button>

                  {replyingTo === c._id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a reply..."
                        className="input-field py-2 text-xs"
                      />
                      <Button size="sm" onClick={() => handleAddReply(c._id)}>
                        Reply
                      </Button>
                    </div>
                  )}

                  {c.replies.length > 0 && (
                    <div className="ml-5 space-y-2.5 border-l-2 border-indigo-100 pl-4 pt-1">
                      {c.replies.map((rep) => (
                        <div key={rep._id} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <UserBadge author={rep.author} compact />
                            <span className="text-[11px] text-slate-400">
                              {formatRelativeTime(rep.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700">{rep.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {post && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="community-post"
          targetId={post._id}
          targetTitle={post.title}
        />
      )}
    </AppShell>
  );
}
