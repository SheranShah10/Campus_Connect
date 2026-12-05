'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  GraduationCap,
  Plus,
  Search,
  MessageSquare,
  Calendar,
  Shield,
  Upload,
  BookMarked,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError, uploadDocumentFile } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { UserBadge } from '@/components/ui/UserBadge';
import { ACADEMIC_RESOURCE_TYPES, formatRelativeTime, formatShortDate } from '@/lib/utils';
import type {
  AcademicRequestItem,
  AcademicResourceType,
  FileAttachment,
} from '@/lib/types';

function AcademicHelpContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [requests, setRequests] = useState<AcademicRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [form, setForm] = useState({
    title: '',
    courseName: '',
    courseCode: '',
    department: 'Computer Science',
    semester: 'Semester 6',
    resourceType: 'Past Paper' as AcademicResourceType,
    description: '',
    deadline: '',
    attachments: [] as FileAttachment[],
    isAnonymous: false,
  });

  useEffect(() => {
    const typeParam = searchParams?.get('new');
    if (typeParam) {
      const validType = ACADEMIC_RESOURCE_TYPES.includes(typeParam as AcademicResourceType)
        ? (typeParam as AcademicResourceType)
        : 'Past Paper';
      setForm((f) => ({
        ...f,
        resourceType: validType,
        isAnonymous: user?.defaultAnonymousMode || false,
      }));
      setModalOpen(true);
    }
  }, [searchParams, user?.defaultAnonymousMode]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (resourceType !== 'all') params.set('resourceType', resourceType);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (department.trim()) params.set('department', department.trim());
      if (semester.trim()) params.set('semester', semester.trim());

      const data = await apiRequest<{ requests: AcademicRequestItem[] }>(
        `/academic-requests?${params.toString()}`
      );
      setRequests(data.requests);
    } finally {
      setLoading(false);
    }
  }, [search, resourceType, statusFilter, department, semester]);

  useEffect(() => {
    const timer = setTimeout(fetchRequests, 200);
    return () => clearTimeout(timer);
  }, [fetchRequests]);

  const handleAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await uploadDocumentFile(file);
      setForm((f) => ({ ...f, attachments: [...f.attachments, uploaded] }));
      toast({ variant: 'success', title: `Attached ${uploaded.originalName}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'File upload failed',
        description: err instanceof ApiError ? err.message : 'Unsupported or unsafe file.',
      });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: 'error', title: 'Please sign in to post a request' });
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/academic-requests', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          deadline: form.deadline || null,
        }),
      });
      toast({ variant: 'success', title: 'Academic request published!' });
      setModalOpen(false);
      setForm({
        title: '',
        courseName: '',
        courseCode: '',
        department: user.department || 'Computer Science',
        semester: user.semester || 'Semester 6',
        resourceType: 'Past Paper',
        description: '',
        deadline: '',
        attachments: [],
        isAnonymous: user.defaultAnonymousMode,
      });
      fetchRequests();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Unable to publish request',
        description: err instanceof ApiError ? err.message : 'Please check all fields.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Academic Help &amp; Resource Requests
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Request past papers, lecture notes, study guides, and lab manuals from verified peers.
            </p>
          </div>
          <Button
            onClick={() => {
              setForm((f) => ({
                ...f,
                department: user?.department || f.department,
                semester: user?.semester || f.semester,
                isAnonymous: user?.defaultAnonymousMode || false,
              }));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Academic Request
          </Button>
        </div>

        {/* Integrity Safeguard Banner */}
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
          <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <p>
            <strong>Academic Integrity Commitment:</strong> Share study guides, past practice
            papers, and conceptual explanations to support genuine learning — never submit
            another student&apos;s work as your own.
          </p>
        </div>

        {/* Filters */}
        <div className="surface-card p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search course code (CS-301), title, topic..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value)}
            className="input-field"
          >
            <option value="all">All Resource Types</option>
            {ACADEMIC_RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Fulfilled">Fulfilled</option>
            <option value="Closed">Closed</option>
          </select>

          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Department..."
            className="input-field"
          />
        </div>

        {/* Request Cards */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="No academic requests found"
            description="Be the first to ask for study notes, past papers, or conceptual guidance."
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create Request
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {requests.map((reqItem) => (
              <Link
                key={reqItem._id}
                href={`/academic-help/${reqItem._id}`}
                className="surface-card-hover flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                        {reqItem.courseCode}
                      </span>
                      <Badge variant={statusBadgeVariant(reqItem.status)}>
                        {reqItem.status}
                      </Badge>
                    </div>
                    <Badge variant="default">{reqItem.resourceType}</Badge>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">
                    {reqItem.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {reqItem.courseName} • {reqItem.department} • {reqItem.semester}
                  </p>
                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-600 leading-relaxed">
                    {reqItem.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <UserBadge author={reqItem.author} compact />
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    {reqItem.deadline && (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <Calendar className="h-3.5 w-3.5" /> Due{' '}
                        {formatShortDate(reqItem.deadline)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                      <MessageSquare className="h-3.5 w-3.5" /> {reqItem.responsesCount}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(reqItem.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Create Request Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Request Academic Resource or Help"
        subtitle="Specify course details so knowledgeable peers can share the exact material you need."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Request Title
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Need CS-301 Midterm Past Paper & DP Study Guide"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Course Name
              </label>
              <input
                required
                value={form.courseName}
                onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                placeholder="Design & Analysis of Algorithms"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Course Code
              </label>
              <input
                required
                value={form.courseCode}
                onChange={(e) => setForm({ ...form, courseCode: e.target.value.toUpperCase() })}
                placeholder="CS-301"
                className="input-field font-mono"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Department
              </label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Semester
              </label>
              <input
                required
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Resource Type
              </label>
              <select
                value={form.resourceType}
                onChange={(e) =>
                  setForm({ ...form, resourceType: e.target.value as AcademicResourceType })
                }
                className="input-field"
              >
                {ACADEMIC_RESOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Optional Deadline
              </label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                What Do You Need?
              </label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe specific topics, chapters, or exam prep materials needed..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Reference File Attachment (Optional — PDF, DOCX, PPTX, Image)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600 hover:border-indigo-400">
                <Upload className="h-4 w-4 text-indigo-600" />
                {uploadingFile ? 'Uploading...' : 'Attach Syllabus or Reference File'}
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,image/jpeg,image/png,image/webp"
                  onChange={handleAttachment}
                  className="hidden"
                />
              </label>
              {form.attachments.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.attachments.map((att, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
                    >
                      {att.originalName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-navy-700" />
              <div>
                <span className="block text-xs font-bold text-slate-900">Request Anonymously</span>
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
              Post Request
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function AcademicHelpPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="grid gap-4 md:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </AppShell>
      }
    >
      <AcademicHelpContent />
    </Suspense>
  );
}
