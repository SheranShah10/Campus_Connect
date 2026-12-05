'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  PackageSearch,
  Plus,
  Search,
  MapPin,
  Calendar,
  Shield,
  Upload,
  Lock,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError, uploadImageFile } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { UserBadge } from '@/components/ui/UserBadge';
import { LOST_FOUND_CATEGORIES, formatShortDate } from '@/lib/utils';
import type { LostFoundCategory, LostFoundItem } from '@/lib/types';

function LostFoundContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [form, setForm] = useState({
    type: 'lost' as 'lost' | 'found',
    title: '',
    category: 'electronics' as LostFoundCategory,
    description: '',
    location: '',
    dateOccurred: new Date().toISOString().slice(0, 10),
    imageUrl: null as string | null,
    contactPreference: 'CampusConnect Internal Messaging',
    isAnonymous: false,
    verificationQuestion1: '',
    verificationQuestion2: '',
  });

  useEffect(() => {
    const newParam = searchParams?.get('new');
    if (newParam === 'lost' || newParam === 'found') {
      setForm((f) => ({
        ...f,
        type: newParam,
        isAnonymous: user?.defaultAnonymousMode || false,
      }));
      setModalOpen(true);
    }
  }, [searchParams, user?.defaultAnonymousMode]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (locationFilter.trim()) params.set('location', locationFilter.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (search.trim()) params.set('search', search.trim());

      const data = await apiRequest<{ items: LostFoundItem[] }>(
        `/lost-found?${params.toString()}`
      );
      setItems(data.items);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, categoryFilter, statusFilter, locationFilter, dateFrom, search]);

  useEffect(() => {
    const timer = setTimeout(fetchItems, 200);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const uploaded = await uploadImageFile(file, 'images');
      setForm((f) => ({ ...f, imageUrl: uploaded.url }));
      toast({ variant: 'success', title: 'Item photo uploaded' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Image upload failed',
        description: err instanceof ApiError ? err.message : 'Check image format & size.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: 'error', title: 'Please sign in to report an item' });
      return;
    }
    setSubmitting(true);
    try {
      const verificationQuestions = [form.verificationQuestion1, form.verificationQuestion2]
        .map((q) => q.trim())
        .filter(Boolean)
        .map((question) => ({ question }));

      await apiRequest('/lost-found', {
        method: 'POST',
        body: JSON.stringify({
          type: form.type,
          title: form.title,
          category: form.category,
          description: form.description,
          location: form.location,
          dateOccurred: form.dateOccurred,
          imageUrl: form.imageUrl,
          contactPreference: form.contactPreference,
          isAnonymous: form.isAnonymous,
          verificationQuestions: form.type === 'found' ? verificationQuestions : [],
        }),
      });

      toast({
        variant: 'success',
        title: `${form.type === 'lost' ? 'Lost' : 'Found'} item submitted!`,
        description:
          user.role === 'admin'
            ? 'Published immediately.'
            : 'Sent to Admin Portal for approval before appearing to your university pool.',
      });
      setModalOpen(false);
      setForm({
        type: 'lost',
        title: '',
        category: 'electronics',
        description: '',
        location: '',
        dateOccurred: new Date().toISOString().slice(0, 10),
        imageUrl: null,
        contactPreference: 'CampusConnect Internal Messaging',
        isAnonymous: user.defaultAnonymousMode,
        verificationQuestion1: '',
        verificationQuestion2: '',
      });
      fetchItems();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Failed to submit report',
        description: err instanceof ApiError ? err.message : 'Please check required fields.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Lost &amp; Found Hub
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Report missing gear, verify ownership safely, and recover items across campus.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setForm((f) => ({
                  ...f,
                  type: 'found',
                  isAnonymous: user?.defaultAnonymousMode || false,
                }));
                setModalOpen(true);
              }}
            >
              <Sparkles className="h-4 w-4 text-sky-600" /> Report Found Item
            </Button>
            <Button
              onClick={() => {
                setForm((f) => ({
                  ...f,
                  type: 'lost',
                  isAnonymous: user?.defaultAnonymousMode || false,
                }));
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Report Lost Item
            </Button>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p>
            <strong>Sensitive Information Protection:</strong> Serial numbers, ID digits, and
            private contact details are automatically masked in public listings. Use private
            verification questions and internal messaging to confirm ownership securely.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="surface-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'lost', 'found'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTypeFilter(tab)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  typeFilter === tab
                    ? 'bg-navy-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'all' ? 'All Items' : `${tab} Items`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, brand, description..."
                className="input-field pl-9"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-field"
            >
              <option value="all">All Categories</option>
              {LOST_FOUND_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="all">All Statuses</option>
              <option value="Lost">Lost</option>
              <option value="Found">Found</option>
              <option value="Claimed">Claimed</option>
              <option value="Returned">Returned</option>
            </select>

            <input
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter location..."
              className="input-field"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <label className="flex items-center gap-2">
              <span>Occurred after:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700"
              />
            </label>
            {(search || categoryFilter !== 'all' || statusFilter !== 'all' || locationFilter || dateFrom) && (
              <button
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                  setLocationFilter('');
                  setDateFrom('');
                }}
                className="font-semibold text-indigo-700 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-6 w-6" />}
            title="No Lost & Found reports match your filters"
            description="Try widening your search criteria or submit a new report so the campus community can help."
            action={
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create Report
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Link
                key={item._id}
                href={`/lost-found/${item._id}`}
                className="surface-card-hover flex flex-col overflow-hidden"
              >
                {item.imageUrl ? (
                  <div className="h-44 w-full bg-slate-100 overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-32 w-full items-center justify-between bg-gradient-to-br from-slate-100 to-indigo-50/70 px-5">
                    <span className="rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 shadow-sm">
                      {item.category}
                    </span>
                    <PackageSearch className="h-10 w-10 text-indigo-300" />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                      {item.approvalStatus === 'pending' && (
                        <Badge variant="amber">Pending Admin Approval</Badge>
                      )}
                      {item.approvalStatus === 'rejected' && (
                        <Badge variant="rose">Not Approved</Badge>
                      )}
                    </div>
                    <span className="text-xs font-medium capitalize text-slate-400">
                      {item.category}
                    </span>
                  </div>

                  <h3 className="mt-3 line-clamp-1 text-base font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 leading-relaxed flex-1">
                    {item.description}
                  </p>

                  <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span className="truncate">{item.location}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {formatShortDate(item.dateOccurred)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
                    <UserBadge author={item.author} compact />
                    {item.claimsCount > 0 && (
                      <span className="text-[11px] font-semibold text-amber-700">
                        {item.claimsCount} claim{item.claimsCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Create Lost / Found Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.type === 'lost' ? 'Report a Lost Item' : 'Report a Found Item'}
        subtitle="Provide clear location & visual details while omitting sensitive serial numbers."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {(['lost', 'found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm((f) => ({ ...f, type: t }))}
                className={`rounded-lg py-2 text-xs font-bold capitalize transition-all ${
                  form.type === t
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'lost' ? 'I Lost Something' : 'I Found Something'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Item Title
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Space Gray MacBook Air 13-inch"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as LostFoundCategory })
                }
                className="input-field"
              >
                {LOST_FOUND_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                {form.type === 'lost' ? 'Date Lost' : 'Date Found'}
              </label>
              <input
                type="date"
                required
                value={form.dateOccurred}
                onChange={(e) => setForm({ ...form, dateOccurred: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                {form.type === 'lost' ? 'Last Seen Location' : 'Location Found'}
              </label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Green Library 2nd Floor Quiet Zone"
                className="input-field"
              />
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
                placeholder="Describe distinguishing marks, case color, etc. Do NOT share full ID or serial numbers."
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Contact Preference
              </label>
              <input
                value={form.contactPreference}
                onChange={(e) => setForm({ ...form, contactPreference: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Item Image (Optional)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40">
                <Upload className="h-4 w-4 text-indigo-600" />
                {uploadingImage
                  ? 'Uploading...'
                  : form.imageUrl
                  ? 'Photo Uploaded (Replace)'
                  : 'Upload JPG/PNG/WEBP'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {form.type === 'found' && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-2.5">
              <p className="text-xs font-bold text-sky-900">
                Ownership Verification Questions (Optional)
              </p>
              <p className="text-[11px] text-sky-800">
                Ask details only the true owner would know (e.g., wallpaper, hidden engraving,
                contents inside wallet).
              </p>
              <input
                value={form.verificationQuestion1}
                onChange={(e) => setForm({ ...form, verificationQuestion1: e.target.value })}
                placeholder="Verification Question 1"
                className="input-field bg-white"
              />
              <input
                value={form.verificationQuestion2}
                onChange={(e) => setForm({ ...form, verificationQuestion2: e.target.value })}
                placeholder="Verification Question 2 (optional)"
                className="input-field bg-white"
              />
            </div>
          )}

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-navy-700" />
              <div>
                <span className="block text-xs font-bold text-slate-900">Post Anonymously</span>
                <span className="block text-[11px] text-slate-500">
                  Your name &amp; profile remain hidden to other students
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
              Publish Report
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function LostFoundPage() {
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
      <LostFoundContent />
    </Suspense>
  );
}
