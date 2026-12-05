'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Users,
  PackageSearch,
  GraduationCap,
  BookOpen,
  Globe,
  Flag,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Ban,
  Eye,
  Trash2,
  Plus,
  BarChart3,
  MessageSquare,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime } from '@/lib/utils';

interface AnalyticsData {
  totalStudents: number;
  verifiedStudents: number;
  totalLostItems: number;
  totalFoundItems: number;
  totalRecoveredItems: number;
  totalAcademicRequests: number;
  totalFulfilledRequests: number;
  totalResourcesShared: number;
  totalCommunityPosts: number;
  pendingReports: number;
  pendingLostFoundApprovals: number;
  mostActiveCategories: Array<{ category: string; count: number }>;
}

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  university: string;
  department: string;
  role: 'student' | 'admin';
  status: 'active' | 'suspended' | 'banned';
  isEmailVerified: boolean;
  createdAt: string;
}

interface AdminLostFoundItem {
  _id: string;
  type: 'lost' | 'found';
  title: string;
  category: string;
  location: string;
  university: string;
  status: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  isAnonymous: boolean;
  author?: { name: string; email: string; phoneNumber?: string; university: string };
  createdAt: string;
}

interface AdminCommunityPost {
  _id: string;
  title: string;
  category: string;
  university: string;
  isAnonymous: boolean;
  author?: { name: string; email: string; phoneNumber?: string };
  createdAt: string;
}

interface AdminAcademicRequest {
  _id: string;
  title: string;
  courseCode: string;
  university: string;
  status: string;
  author?: { name: string; email: string; phoneNumber?: string };
  createdAt: string;
}

interface AdminDomain {
  _id: string;
  domain: string;
  universityName: string;
  isActive: boolean;
}

interface AdminReport {
  _id: string;
  reporter?: { name: string; email: string };
  targetType: 'lost-found' | 'academic-request' | 'resource' | 'community-post' | 'user';
  targetId: string;
  targetTitle?: string;
  reason: string;
  details: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt: string;
}

interface AdminResource {
  _id: string;
  title: string;
  courseCode: string;
  university: string;
  originalName: string;
  downloadsCount: number;
  author?: { name: string; email: string };
}

interface AuditEntry {
  _id: string;
  actor?: { name: string; email: string };
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState<
    'overview' | 'lostFound' | 'posts' | 'reports' | 'users' | 'domains' | 'resources' | 'logs'
  >('overview');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [lostFoundItems, setLostFoundItems] = useState<AdminLostFoundItem[]>([]);
  const [lfFilter, setLfFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [communityPosts, setCommunityPosts] = useState<AdminCommunityPost[]>([]);
  const [academicRequests, setAcademicRequests] = useState<AdminAcademicRequest[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [domains, setDomains] = useState<AdminDomain[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [resources, setResources] = useState<AdminResource[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const [newDomain, setNewDomain] = useState({ domain: '', universityName: '' });
  const [revealModal, setRevealModal] = useState<{
    targetType: AdminReport['targetType'];
    targetId: string;
  } | null>(null);
  const [revealReason, setRevealReason] = useState('');
  const [revealedAuthor, setRevealedAuthor] = useState<{
    name: string;
    email: string;
    university: string;
    department: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [anRes, lfRes, commRes, acRes, uRes, dRes, repRes, resRes, logRes] =
        await Promise.all([
          apiRequest<{ analytics: AnalyticsData }>('/admin/analytics'),
          apiRequest<{ items: AdminLostFoundItem[] }>(
            `/admin/lost-found${lfFilter !== 'all' ? `?approvalStatus=${lfFilter}` : ''}`
          ),
          apiRequest<{ posts: AdminCommunityPost[] }>('/admin/community'),
          apiRequest<{ requests: AdminAcademicRequest[] }>('/admin/academic-requests'),
          apiRequest<{ users: AdminUser[] }>(
            `/admin/users${userSearch ? `?search=${encodeURIComponent(userSearch)}` : ''}`
          ),
          apiRequest<{ domains: AdminDomain[] }>('/admin/domains'),
          apiRequest<{ reports: AdminReport[] }>('/admin/reports'),
          apiRequest<{ resources: AdminResource[] }>('/admin/resources'),
          apiRequest<{ logs: AuditEntry[] }>('/admin/audit-logs'),
        ]);
      setAnalytics(anRes.analytics);
      setLostFoundItems(lfRes.items);
      setCommunityPosts(commRes.posts);
      setAcademicRequests(acRes.requests);
      setUsers(uRes.users);
      setDomains(dRes.domains);
      setReports(repRes.reports);
      setResources(resRes.resources);
      setLogs(logRes.logs);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Admin load error',
        description: err instanceof ApiError ? err.message : 'Unable to fetch admin data.',
      });
    }
  }, [user, lfFilter, userSearch, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <AppShell>
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Administrator Portal"
          description="Sign in with your administrator account to approve Lost & Found items, manage university pools, and moderate all platform posts."
          action={
            <Link href="/login">
              <Button>Go to Admin Sign In</Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const handleLostFoundApproval = async (
    id: string,
    approvalStatus: 'approved' | 'rejected'
  ) => {
    let rejectionReason = '';
    if (approvalStatus === 'rejected') {
      rejectionReason =
        prompt('Optional reason for rejecting this Lost & Found item:') || '';
    }
    await apiRequest(`/admin/lost-found/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus, rejectionReason }),
    });
    toast({
      variant: 'success',
      title:
        approvalStatus === 'approved'
          ? 'Lost & Found item approved & published!'
          : 'Lost & Found item rejected',
    });
    loadAll();
  };

  const handleLostFoundMarkReturned = async (id: string) => {
    await apiRequest(`/admin/lost-found/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Returned' }),
    });
    toast({ variant: 'success', title: 'Marked as Returned' });
    loadAll();
  };

  const removeLostFound = async (id: string) => {
    if (!confirm('Remove this Lost & Found post?')) return;
    await apiRequest(`/admin/lost-found/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: 'Removed by administrator' }),
    });
    toast({ variant: 'success', title: 'Lost & Found post removed' });
    loadAll();
  };

  const removeCommunityPost = async (id: string) => {
    if (!confirm('Remove this community post?')) return;
    await apiRequest(`/admin/community/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: 'Removed by administrator' }),
    });
    toast({ variant: 'success', title: 'Community post removed' });
    loadAll();
  };

  const removeAcademicRequest = async (id: string) => {
    if (!confirm('Remove this academic request?')) return;
    await apiRequest(`/admin/academic-requests/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: 'Removed by administrator' }),
    });
    toast({ variant: 'success', title: 'Academic request removed' });
    loadAll();
  };

  const updateUserAccount = async (
    id: string,
    payload: {
      status?: 'active' | 'suspended' | 'banned';
      isEmailVerified?: boolean;
      reason?: string;
    }
  ) => {
    await apiRequest(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    toast({ variant: 'success', title: 'User account updated' });
    loadAll();
  };

  const addDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/domains', {
        method: 'POST',
        body: JSON.stringify(newDomain),
      });
      setNewDomain({ domain: '', universityName: '' });
      toast({ variant: 'success', title: 'University domain approved' });
      loadAll();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not add domain',
        description: err instanceof ApiError ? err.message : 'Error adding domain.',
      });
    }
  };

  const toggleDomain = async (d: AdminDomain) => {
    await apiRequest(`/admin/domains/${d._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    loadAll();
  };

  const handleReportAction = async (
    reportId: string,
    status: 'resolved' | 'dismissed',
    removeTargetContent: boolean
  ) => {
    await apiRequest(`/admin/reports/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        removeTargetContent,
        resolutionNotes: removeTargetContent
          ? 'Content removed after moderation review'
          : 'Reviewed and dismissed',
      }),
    });
    toast({ variant: 'success', title: `Report ${status}` });
    loadAll();
  };

  const handleRevealAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revealModal || revealModal.targetType === 'user') return;
    try {
      const res = await apiRequest<{
        author: { name: string; email: string; university: string; department: string };
      }>('/admin/moderation/reveal-author', {
        method: 'POST',
        body: JSON.stringify({
          targetType: revealModal.targetType,
          targetId: revealModal.targetId,
          reason: revealReason,
        }),
      });
      setRevealedAuthor(res.author);
      toast({ variant: 'info', title: 'Audited identity disclosure logged' });
      loadAll();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Disclosure failed',
        description: err instanceof ApiError ? err.message : 'Provide a valid reason.',
      });
    }
  };

  const removeResource = async (id: string) => {
    if (!confirm('Remove this uploaded resource?')) return;
    await apiRequest(`/admin/resources/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: 'Removed via admin resource manager' }),
    });
    toast({ variant: 'success', title: 'Resource removed' });
    loadAll();
  };

  const maxCategoryCount = Math.max(
    1,
    ...(analytics?.mostActiveCategories.map((c) => c.count) || [1])
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Admin Management Portal
            </h1>
            <p className="text-sm text-slate-500">
              Approve received Lost &amp; Found reports, remove any post across university pools,
              and manage students &amp; domains.
            </p>
          </div>
          <Badge variant="indigo">
            <ShieldAlert className="h-3.5 w-3.5" /> Full Platform Control
          </Badge>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview' as const, label: 'Analytics', icon: BarChart3 },
            {
              id: 'lostFound' as const,
              label: `Lost & Found Approvals (${analytics?.pendingLostFoundApprovals || 0})`,
              icon: PackageSearch,
            },
            {
              id: 'posts' as const,
              label: `Posts & Requests (${communityPosts.length + academicRequests.length})`,
              icon: MessageSquare,
            },
            {
              id: 'reports' as const,
              label: `Reports (${analytics?.pendingReports || 0})`,
              icon: Flag,
            },
            { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
            { id: 'domains' as const, label: 'University Domains', icon: Globe },
            { id: 'resources' as const, label: `Resources (${resources.length})`, icon: BookOpen },
            { id: 'logs' as const, label: 'Audit Logs', icon: ClipboardList },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-navy-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Overview Analytics */}
        {tab === 'overview' && analytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="surface-card p-5 border-amber-200 bg-amber-50/40">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Pending L&amp;F Approvals
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-amber-900">
                  {analytics.pendingLostFoundApprovals}
                </p>
                <button
                  onClick={() => setTab('lostFound')}
                  className="mt-1 text-xs font-semibold text-indigo-700 hover:underline"
                >
                  Review Lost &amp; Found queue →
                </button>
              </div>

              <div className="surface-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Registered Students
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-navy-900">
                  {analytics.totalStudents}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  {analytics.verifiedStudents} email-verified
                </p>
              </div>

              <div className="surface-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Lost / Recovered Items
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-navy-900">
                  {analytics.totalLostItems} / {analytics.totalRecoveredItems}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {analytics.totalFoundItems} found items logged
                </p>
              </div>

              <div className="surface-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Academic &amp; Resources
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-navy-900">
                  {analytics.totalAcademicRequests} / {analytics.totalResourcesShared}
                </p>
                <p className="mt-1 text-xs text-indigo-700">
                  {analytics.totalFulfilledRequests} requests fulfilled
                </p>
              </div>
            </div>

            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Most Active Categories</h2>
                <span className="text-xs text-slate-400">Across all university pools</span>
              </div>
              {analytics.mostActiveCategories.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No category activity recorded yet. Activity will populate as students post.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.mostActiveCategories.map((cat) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 capitalize">
                          {cat.category}
                        </span>
                        <span className="font-mono font-bold text-indigo-700">{cat.count}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-navy-700 to-indigo-500 transition-all"
                          style={{ width: `${Math.round((cat.count / maxCategoryCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Lost & Found Approvals & Management */}
        {tab === 'lostFound' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setLfFilter(st)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize ${
                    lfFilter === st
                      ? 'bg-navy-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {lostFoundItems.length === 0 ? (
              <div className="surface-card p-8 text-center text-sm text-slate-500">
                No Lost &amp; Found submissions in this queue.
              </div>
            ) : (
              <div className="space-y-3">
                {lostFoundItems.map((item) => (
                  <div key={item._id} className="surface-card p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            item.approvalStatus === 'approved'
                              ? 'emerald'
                              : item.approvalStatus === 'pending'
                              ? 'amber'
                              : 'rose'
                          }
                        >
                          {item.approvalStatus.toUpperCase()}
                        </Badge>
                        <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                        <Badge variant="indigo">{item.university}</Badge>
                        <span className="text-xs text-slate-400">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <Link
                        href={`/lost-found/${item._id}`}
                        className="text-xs font-semibold text-indigo-700 hover:underline"
                      >
                        Inspect details →
                      </Link>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-500">
                        Location: {item.location} • Category: {item.category}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Submitted by: <strong>{item.author?.name || 'Student'}</strong> (
                        {item.author?.email} • {item.author?.phoneNumber || 'No phone'})
                        {item.isAnonymous && ' [Posted Anonymously]'}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {item.approvalStatus !== 'approved' && (
                        <Button
                          size="sm"
                          onClick={() => handleLostFoundApproval(item._id, 'approved')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Publish
                        </Button>
                      )}
                      {item.approvalStatus === 'pending' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleLostFoundApproval(item._id, 'rejected')}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      )}
                      {item.status !== 'Returned' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleLostFoundMarkReturned(item._id)}
                        >
                          Mark Returned
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => removeLostFound(item._id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove Post
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* All Community Posts & Academic Requests */}
        {tab === 'posts' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="surface-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageSquare className="h-4 w-4 text-indigo-600" /> Community Posts (
                {communityPosts.length})
              </h2>
              {communityPosts.length === 0 ? (
                <p className="text-xs text-slate-500">No community posts yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {communityPosts.map((p) => (
                    <div key={p._id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="indigo">{p.university}</Badge>
                          <Badge>{p.category}</Badge>
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-slate-900">{p.title}</p>
                        <p className="text-xs text-slate-500">
                          {p.author?.name} ({p.author?.phoneNumber || p.author?.email})
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => removeCommunityPost(p._id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <GraduationCap className="h-4 w-4 text-indigo-600" /> Academic Requests (
                {academicRequests.length})
              </h2>
              {academicRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No academic requests yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {academicRequests.map((r) => (
                    <div key={r._id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="indigo">{r.university}</Badge>
                          <span className="font-mono text-xs font-bold text-indigo-700">
                            {r.courseCode}
                          </span>
                          <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge>
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-slate-900">{r.title}</p>
                        <p className="text-xs text-slate-500">
                          {r.author?.name} ({r.author?.phoneNumber || r.author?.email})
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => removeAcademicRequest(r._id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Reports Moderation Queue */}
        {tab === 'reports' && (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="surface-card p-8 text-center text-sm text-slate-500">
                No moderation reports submitted yet.
              </div>
            ) : (
              reports.map((rep) => (
                <div key={rep._id} className="surface-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(rep.status)}>{rep.status}</Badge>
                      <Badge>{rep.targetType}</Badge>
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(rep.createdAt)}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      Reported by {rep.reporter?.name || 'Student'}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {rep.targetTitle || `Target ID: ${rep.targetId}`}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-rose-700">
                      Reason: {rep.reason}
                    </p>
                    {rep.details && <p className="mt-1 text-xs text-slate-600">{rep.details}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {rep.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleReportAction(rep._id, 'resolved', true)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove Content &amp; Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleReportAction(rep._id, 'dismissed', false)}
                        >
                          Dismiss Report
                        </Button>
                      </>
                    )}
                    {rep.targetType !== 'user' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setRevealModal({ targetType: rep.targetType, targetId: rep.targetId });
                          setRevealedAuthor(null);
                          setRevealReason('');
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" /> Audited Identity Check
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Users Management (with Phone Number) */}
        {tab === 'users' && (
          <div className="surface-card p-5 space-y-4">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, email, university, department..."
              className="input-field max-w-md"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider">
                    <th className="py-3 pr-4">Student</th>
                    <th className="py-3 pr-4">Phone Number</th>
                    <th className="py-3 pr-4">University Pool</th>
                    <th className="py-3 pr-4">Verification</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-700">{u.phoneNumber}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-800">{u.university}</p>
                        <p className="text-slate-500">{u.department}</p>
                      </td>
                      <td className="py-3 pr-4">
                        {u.isEmailVerified ? (
                          <Badge variant="emerald">Verified</Badge>
                        ) : (
                          <Badge variant="amber">Unverified</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            u.status === 'active'
                              ? 'indigo'
                              : u.status === 'suspended'
                              ? 'amber'
                              : 'rose'
                          }
                        >
                          {u.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        {!u.isEmailVerified && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateUserAccount(u._id, { isEmailVerified: true })}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                          </Button>
                        )}
                        {u.role !== 'admin' && u.status === 'active' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              updateUserAccount(u._id, {
                                status: 'suspended',
                                reason: 'Suspended by administrator',
                              })
                            }
                          >
                            <Ban className="h-3.5 w-3.5" /> Suspend
                          </Button>
                        )}
                        {u.status !== 'active' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              updateUserAccount(u._id, {
                                status: 'active',
                                reason: 'Reinstated by administrator',
                              })
                            }
                          >
                            Reinstate
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* University Email Domains */}
        {tab === 'domains' && (
          <div className="space-y-4">
            <form onSubmit={addDomain} className="surface-card p-5 flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Email Domain (e.g. bahria.edu.pk)
                </label>
                <input
                  required
                  value={newDomain.domain}
                  onChange={(e) => setNewDomain({ ...newDomain, domain: e.target.value })}
                  placeholder="bahria.edu.pk"
                  className="input-field"
                />
              </div>
              <div className="flex-1 min-w-[220px]">
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  University Name
                </label>
                <input
                  required
                  value={newDomain.universityName}
                  onChange={(e) => setNewDomain({ ...newDomain, universityName: e.target.value })}
                  placeholder="Bahria University"
                  className="input-field"
                />
              </div>
              <Button type="submit">
                <Plus className="h-4 w-4" /> Approve Domain
              </Button>
            </form>

            <div className="surface-card divide-y divide-slate-100">
              {domains.map((d) => (
                <div key={d._id} className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-mono text-sm font-bold text-indigo-700">{d.domain}</p>
                    <p className="text-xs text-slate-500">{d.universityName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={d.isActive ? 'emerald' : 'default'}>
                      {d.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => toggleDomain(d)}>
                      {d.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Uploaded Resources */}
        {tab === 'resources' && (
          <div className="surface-card divide-y divide-slate-100">
            {resources.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No uploaded resources yet.
              </div>
            ) : (
              resources.map((r) => (
                <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{r.university}</Badge>
                      <span className="font-mono text-xs font-bold text-indigo-700">
                        {r.courseCode}
                      </span>
                      <span className="text-xs text-slate-400">{r.downloadsCount} downloads</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.originalName} • Uploaded by {r.author?.name || 'Student'}
                    </p>
                  </div>
                  <Button size="sm" variant="danger" onClick={() => removeResource(r._id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Audit Logs */}
        {tab === 'logs' && (
          <div className="surface-card divide-y divide-slate-100">
            {logs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No audit entries yet.</div>
            ) : (
              logs.map((log) => (
                <div
                  key={log._id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-navy-800">{log.action}</span>
                    <span className="ml-2 text-slate-500">
                      by {log.actor?.name || 'Admin'} ({log.targetType}: {log.targetId})
                    </span>
                    <p className="mt-0.5 text-slate-600">{log.reason}</p>
                  </div>
                  <span className="text-slate-400">{formatRelativeTime(log.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Audited Identity Disclosure Modal */}
      <Modal
        open={Boolean(revealModal)}
        onClose={() => setRevealModal(null)}
        title="Audited Moderation Identity Disclosure"
        subtitle="Access is permanently logged to the immutable administrative audit trail."
      >
        <form onSubmit={handleRevealAuthor} className="space-y-4">
          <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            Anonymous identity protection is strictly enforced. Only reveal an author&apos;s
            account for documented trust &amp; safety or severe abuse investigations.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Documented Reason (min 10 characters)
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={revealReason}
              onChange={(e) => setRevealReason(e.target.value)}
              placeholder="Case reference or policy violation rationale..."
              className="input-field"
            />
          </div>

          {revealedAuthor && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs space-y-1">
              <p className="font-bold text-navy-900">Disclosed Account Record (Logged):</p>
              <p>Name: {revealedAuthor.name}</p>
              <p>Email: {revealedAuthor.email}</p>
              <p>
                University: {revealedAuthor.university} ({revealedAuthor.department})
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRevealModal(null)}>
              Close
            </Button>
            <Button type="submit" variant="danger">
              Log &amp; Reveal Author
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
