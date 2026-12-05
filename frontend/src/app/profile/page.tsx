'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  UserCircle,
  CheckCircle2,
  Upload,
  Award,
  BookOpen,
  PackageCheck,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError, uploadImageFile } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { getInitials } from '@/lib/utils';
import type { UserProfile } from '@/lib/types';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState({
    name: '',
    phoneNumber: '',
    university: '',
    department: '',
    degreeProgram: '',
    semester: '',
    bio: '',
    avatarUrl: null as string | null,
  });
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name,
        phoneNumber: user.phoneNumber || '',
        university: user.university,
        department: user.department,
        degreeProgram: user.degreeProgram,
        semester: user.semester,
        bio: user.bio || '',
        avatarUrl: user.avatarUrl,
      });
    }
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadImageFile(file, 'avatars');
      setForm((f) => ({ ...f, avatarUrl: uploaded.url }));
      toast({ variant: 'success', title: 'Avatar uploaded — click Save Profile to apply' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Avatar upload failed',
        description: err instanceof ApiError ? err.message : 'Check image format.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest<{ user: UserProfile }>('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setUser(data.user);
      toast({ variant: 'success', title: 'Profile updated successfully' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to save changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Student Profile</h1>
          <p className="text-sm text-slate-500">
            Manage your academic details visible when posting in Identified Mode.
          </p>
        </div>

        {!user ? (
          <EmptyState
            icon={<UserCircle className="h-6 w-6" />}
            title="Sign in to view your profile"
            description="Edit your university program, semester, and bio."
            action={
              <Link href="/login">
                <Button>Sign In</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="surface-card p-5 flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900">
                    {user.stats.helpfulCount}
                  </p>
                  <p className="text-xs text-slate-500">Helpful Contributions</p>
                </div>
              </div>
              <div className="surface-card p-5 flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900">
                    {user.stats.resourcesShared}
                  </p>
                  <p className="text-xs text-slate-500">Resources Shared</p>
                </div>
              </div>
              <div className="surface-card p-5 flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-slate-900">
                    {user.stats.itemsRecovered}
                  </p>
                  <p className="text-xs text-slate-500">Items Recovered</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSave} className="surface-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center gap-5">
                {form.avatarUrl ? (
                  <img
                    src={form.avatarUrl}
                    alt={form.name}
                    className="h-20 w-20 rounded-full object-cover ring-2 ring-indigo-100"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-navy-700 text-xl font-bold text-white">
                    {getInitials(form.name || user.name)}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{user.name}</h2>
                    {user.isEmailVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{user.email}</p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300">
                    <Upload className="h-3.5 w-3.5 text-indigo-600" />
                    {uploadingAvatar ? 'Uploading...' : 'Change Profile Picture'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Full Name
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phoneNumber}
                    onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    University
                  </label>
                  <input
                    required
                    value={form.university}
                    onChange={(e) => setForm({ ...form, university: e.target.value })}
                    className="input-field"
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
                    Degree Program
                  </label>
                  <input
                    required
                    value={form.degreeProgram}
                    onChange={(e) => setForm({ ...form, degreeProgram: e.target.value })}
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
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    placeholder="Courses you're taking, study interests, or campus clubs..."
                    className="input-field"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  Save Profile
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
