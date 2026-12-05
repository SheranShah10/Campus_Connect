'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Shield, Trash2, ExternalLink } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime } from '@/lib/utils';

interface MyPostsData {
  lostFound: Array<{ _id: string; title: string; status: string; isAnonymous: boolean; createdAt: string }>;
  academicRequests: Array<{ _id: string; title: string; courseCode: string; status: string; isAnonymous: boolean; createdAt: string }>;
  resources: Array<{ _id: string; title: string; courseCode: string; downloadsCount: number; isAnonymous: boolean; createdAt: string }>;
  communityPosts: Array<{ _id: string; title: string; category: string; isAnonymous: boolean; createdAt: string }>;
}

export default function MyPostsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState<MyPostsData | null>(null);
  const [tab, setTab] = useState<'lostFound' | 'academicRequests' | 'resources' | 'communityPosts'>('lostFound');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<MyPostsData>('/users/my-posts');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (endpoint: string) => {
    if (!confirm('Delete this item permanently?')) return;
    try {
      await apiRequest(endpoint, { method: 'DELETE' });
      toast({ variant: 'success', title: 'Deleted successfully' });
      load();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to delete.',
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">My Posts</h1>
          <p className="text-sm text-slate-500">
            Manage your Lost &amp; Found reports, Academic Help requests, shared resources, and posts.
          </p>
        </div>

        {!user ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="Sign in to view your posts"
            description="Access, edit, or delete your posts — including ones published anonymously."
            action={
              <Link href="/login">
                <Button>Sign In</Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'lostFound' as const, label: `Lost & Found (${data?.lostFound.length || 0})` },
                { id: 'academicRequests' as const, label: `Academic Help (${data?.academicRequests.length || 0})` },
                { id: 'resources' as const, label: `Resources (${data?.resources.length || 0})` },
                { id: 'communityPosts' as const, label: `Community (${data?.communityPosts.length || 0})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-navy-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="surface-card p-8 text-center text-sm text-slate-500">
                Loading your posts...
              </div>
            ) : (
              <div className="space-y-3">
                {tab === 'lostFound' &&
                  (data?.lostFound || []).map((item) => (
                    <div
                      key={item._id}
                      className="surface-card flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                          {item.isAnonymous && (
                            <Badge variant="anonymous">
                              <Shield className="h-3 w-3" /> Posted Anonymously
                            </Badge>
                          )}
                          <span className="text-xs text-slate-400">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/lost-found/${item._id}`}>
                          <Button variant="outline" size="sm">
                            <ExternalLink className="h-3.5 w-3.5" /> View
                          </Button>
                        </Link>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(`/lost-found/${item._id}`)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}

                {tab === 'academicRequests' &&
                  (data?.academicRequests || []).map((reqItem) => (
                    <div
                      key={reqItem._id}
                      className="surface-card flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-700">
                            {reqItem.courseCode}
                          </span>
                          <Badge variant={statusBadgeVariant(reqItem.status)}>
                            {reqItem.status}
                          </Badge>
                          {reqItem.isAnonymous && (
                            <Badge variant="anonymous">
                              <Shield className="h-3 w-3" /> Posted Anonymously
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">{reqItem.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/academic-help/${reqItem._id}`}>
                          <Button variant="outline" size="sm">
                            <ExternalLink className="h-3.5 w-3.5" /> Manage
                          </Button>
                        </Link>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(`/academic-requests/${reqItem._id}`)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}

                {tab === 'resources' &&
                  (data?.resources || []).map((res) => (
                    <div
                      key={res._id}
                      className="surface-card flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-700">
                            {res.courseCode}
                          </span>
                          <Badge>{res.downloadsCount} downloads</Badge>
                          {res.isAnonymous && (
                            <Badge variant="anonymous">
                              <Shield className="h-3 w-3" /> Anonymous
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">{res.title}</p>
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(`/resources/${res._id}`)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  ))}

                {tab === 'communityPosts' &&
                  (data?.communityPosts || []).map((post) => (
                    <div
                      key={post._id}
                      className="surface-card flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="indigo">{post.category}</Badge>
                          {post.isAnonymous && (
                            <Badge variant="anonymous">
                              <Shield className="h-3 w-3" /> Anonymous
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">{post.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/community/${post._id}`}>
                          <Button variant="outline" size="sm">
                            <ExternalLink className="h-3.5 w-3.5" /> Open
                          </Button>
                        </Link>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(`/community/${post._id}`)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
