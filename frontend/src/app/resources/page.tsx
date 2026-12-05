'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Download,
  FileText,
  Flag,
  Plus,
  Search,
  Shield,
  ThumbsUp,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError, uploadDocumentFile } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ReportModal } from '@/components/ui/ReportModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { UserBadge } from '@/components/ui/UserBadge';
import { ACADEMIC_RESOURCE_TYPES, formatFileSize } from '@/lib/utils';
import type { AcademicResourceType, FileAttachment, SharedResource } from '@/lib/types';

function ResourcesContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [resources, setResources] = useState<SharedResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams?.get('search') || '');
  const [resourceType, setResourceType] = useState('all');
  const [department, setDepartment] = useState('');
  const [sort, setSort] = useState<'newest' | 'popular'>('popular');

  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<FileAttachment | null>(null);
  const [reportTarget, setReportTarget] = useState<SharedResource | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    courseName: '',
    courseCode: '',
    department: 'Computer Science',
    semester: 'Semester 6',
    resourceType: 'Study Guide' as AcademicResourceType,
    isAnonymous: false,
    integrityConfirmed: false,
  });

  useEffect(() => {
    if (searchParams?.get('new') === '1') {
      setForm((f) => ({
        ...f,
        department: user?.department || f.department,
        semester: user?.semester || f.semester,
        isAnonymous: user?.defaultAnonymousMode || false,
      }));
      setModalOpen(true);
    }
  }, [searchParams, user?.department, user?.semester, user?.defaultAnonymousMode]);

  const fetchResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (resourceType !== 'all') params.set('resourceType', resourceType);
      if (department.trim()) params.set('department', department.trim());
      params.set('sort', sort);

      const data = await apiRequest<{ resources: SharedResource[] }>(
        `/resources?${params.toString()}`
      );
      setResources(data.resources);
    } finally {
      setLoading(false);
    }
  }, [search, resourceType, department, sort]);

  useEffect(() => {
    const t = setTimeout(fetchResources, 200);
    return () => clearTimeout(t);
  }, [fetchResources]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadDocumentFile(file);
      setUploadedFile(uploaded);
      toast({ variant: 'success', title: `File verified & ready: ${uploaded.originalName}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'File rejected',
        description: err instanceof ApiError ? err.message : 'Check file type and size.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: 'error', title: 'Please sign in to share a resource' });
      return;
    }
    if (!uploadedFile) {
      toast({ variant: 'error', title: 'Please upload a PDF, DOCX, PPTX, or image file' });
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/resources', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          fileUrl: uploadedFile.url,
          originalName: uploadedFile.originalName,
          mimeType: uploadedFile.mimeType,
          sizeBytes: uploadedFile.sizeBytes,
        }),
      });
      toast({ variant: 'success', title: 'Resource published to library!' });
      setModalOpen(false);
      setUploadedFile(null);
      setForm({
        title: '',
        description: '',
        courseName: '',
        courseCode: '',
        department: user.department || 'Computer Science',
        semester: user.semester || 'Semester 6',
        resourceType: 'Study Guide',
        isAnonymous: user.defaultAnonymousMode,
        integrityConfirmed: false,
      });
      fetchResources();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Unable to publish resource',
        description: err instanceof ApiError ? err.message : 'Please check all fields.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (res: SharedResource) => {
    try {
      const data = await apiRequest<{ resource: SharedResource }>(
        `/resources/${res._id}/download`,
        { method: 'POST' }
      );
      setResources((prev) => prev.map((r) => (r._id === res._id ? data.resource : r)));
      window.open(res.fileUrl, '_blank', 'noopener,noreferrer');
    } catch {
      window.open(res.fileUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleHelpful = async (res: SharedResource) => {
    if (!user) {
      toast({ variant: 'error', title: 'Sign in to upvote helpful resources' });
      return;
    }
    const data = await apiRequest<{ resource: SharedResource }>(
      `/resources/${res._id}/helpful`,
      { method: 'POST' }
    );
    setResources((prev) => prev.map((r) => (r._id === res._id ? data.resource : r)));
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Academic Resources Library
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Discover peer-vetted past papers, lecture notes, lab manuals, and study sheets.
            </p>
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Share Resource
          </Button>
        </div>

        {/* Search & Filter Bar */}
        <div className="surface-card p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search course code, subject, tags..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value)}
            className="input-field"
          >
            <option value="all">All Types</option>
            {ACADEMIC_RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Filter department..."
            className="input-field"
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'popular')}
            className="input-field"
          >
            <option value="popular">Sort: Most Downloaded</option>
            <option value="newest">Sort: Newest First</option>
          </select>
        </div>

        {/* Resource Cards */}
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : resources.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="No matching resources found"
            description="Try searching a different course code or share a helpful study document."
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Share a Resource
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {resources.map((res) => (
              <div key={res._id} className="surface-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                      {res.courseCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="default">{res.resourceType}</Badge>
                      <button
                        onClick={() => setReportTarget(res)}
                        title="Report resource"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">
                    {res.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {res.department} • {res.semester}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-600 leading-relaxed">
                    {res.description}
                  </p>

                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-200/70">
                    <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                    <span className="truncate font-medium">{res.originalName}</span>
                    <span className="shrink-0 text-slate-400">
                      {formatFileSize(res.sizeBytes)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                  <UserBadge author={res.author} compact />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleHelpful(res)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        res.hasVotedHelpful
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> {res.helpfulCount}
                    </button>

                    <Button size="sm" onClick={() => handleDownload(res)}>
                      <Download className="h-3.5 w-3.5" /> Download ({res.downloadsCount})
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Share Resource Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Share an Academic Resource"
        subtitle="Upload verified study guides, past papers, or notes (PDF, DOCX, PPTX, Images)."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Resource Title
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. CS-301 Dynamic Programming Summary Sheet"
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

            <div className="sm:col-span-2">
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

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Description
              </label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Summarize what topics or exams this resource covers..."
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Upload File (PDF, DOCX, PPTX, JPG/PNG/WEBP up to 15MB)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs font-semibold text-slate-700 hover:border-indigo-400">
                <Upload className="h-4 w-4 text-indigo-600" />
                {uploading
                  ? 'Scanning & Uploading...'
                  : uploadedFile
                  ? `${uploadedFile.originalName} (${formatFileSize(uploadedFile.sizeBytes)})`
                  : 'Choose File to Upload'}
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={form.integrityConfirmed}
              onChange={(e) => setForm({ ...form, integrityConfirmed: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>
              I confirm this file contains no malware, unauthorized private exams, or copyrighted
              material, and is shared solely for legitimate academic learning.
            </span>
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-navy-700" />
              <span className="text-xs font-bold text-slate-900">Share Anonymously</span>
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
              Publish Resource
            </Button>
          </div>
        </form>
      </Modal>

      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="resource"
          targetId={reportTarget._id}
          targetTitle={reportTarget.title}
        />
      )}
    </AppShell>
  );
}

export default function ResourcesPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="grid gap-4 md:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </AppShell>
      }
    >
      <ResourcesContent />
    </Suspense>
  );
}
