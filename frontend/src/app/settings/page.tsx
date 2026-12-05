'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings as SettingsIcon, Shield, Lock, MailCheck, ExternalLink } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { UserProfile } from '@/lib/types';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();

  const [prefs, setPrefs] = useState({
    defaultAnonymousMode: false,
    privacy: {
      showEmail: false,
      showPhoneNumber: false,
      showSemester: true,
      showDepartment: true,
    },
    notificationPrefs: {
      academicResponses: true,
      postComments: true,
      lostFoundMatches: true,
      messages: true,
    },
  });

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setPrefs({
        defaultAnonymousMode: user.defaultAnonymousMode,
        privacy: user.privacy,
        notificationPrefs: user.notificationPrefs,
      });
    }
  }, [user]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const data = await apiRequest<{ user: UserProfile }>('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      });
      setUser(data.user);
      toast({ variant: 'success', title: 'Privacy & preferences saved' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwords),
      });
      setPasswords({ currentPassword: '', newPassword: '' });
      toast({ variant: 'success', title: 'Password changed successfully' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Password change failed',
        description: err instanceof ApiError ? err.message : 'Check current password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      const res = await apiRequest<{ message: string; devVerificationUrl?: string }>(
        '/auth/resend-verification',
        { method: 'POST' }
      );
      if (res.devVerificationUrl) setDevVerifyUrl(res.devVerificationUrl);
      toast({ variant: 'success', title: res.message });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Failed to resend verification',
        description: err instanceof ApiError ? err.message : 'Try again.',
      });
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">
            Configure anonymous defaults, profile privacy, notifications, and account security.
          </p>
        </div>

        {!user ? (
          <EmptyState
            icon={<SettingsIcon className="h-6 w-6" />}
            title="Sign in to manage account settings"
            description="Control your privacy, anonymous mode, and security credentials."
            action={
              <Link href="/login">
                <Button>Sign In</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* University Email Verification */}
            <div className="surface-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MailCheck className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      University Email Verification
                    </h2>
                    <p className="text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
                {user.isEmailVerified ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    Verified University Student
                  </span>
                ) : (
                  <Button size="sm" variant="outline" onClick={handleResendVerification}>
                    Send Verification Link
                  </Button>
                )}
              </div>
              {devVerifyUrl && (
                <a
                  href={devVerifyUrl}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 underline"
                >
                  Open Dev Verification Link <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {/* Privacy & Anonymity */}
            <form onSubmit={handleSavePrefs} className="surface-card p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-navy-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Anonymity &amp; Profile Privacy
                </h2>
              </div>

              <div className="space-y-3 text-sm">
                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-900">
                      Default to Anonymous Mode
                    </span>
                    <span className="block text-xs text-slate-500">
                      Pre-select Anonymous Student mode when creating new posts or requests
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.defaultAnonymousMode}
                    onChange={(e) =>
                      setPrefs({ ...prefs, defaultAnonymousMode: e.target.checked })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-900">
                      Show Department on Public Profile
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.privacy.showDepartment}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        privacy: { ...prefs.privacy, showDepartment: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-900">
                      Show Semester on Public Profile
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.privacy.showSemester}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        privacy: { ...prefs.privacy, showSemester: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-900">
                      Show Email on Public Profile
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.privacy.showEmail}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        privacy: { ...prefs.privacy, showEmail: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-900">
                      Show Phone Number on Public Profile
                    </span>
                    <span className="block text-xs text-slate-500">
                      Keep disabled to share phone number only with platform administrators
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.privacy.showPhoneNumber}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        privacy: { ...prefs.privacy, showPhoneNumber: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={savingPrefs}>
                  Save Privacy Preferences
                </Button>
              </div>
            </form>

            {/* Change Password */}
            <form onSubmit={handlePasswordChange} className="surface-card p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-navy-700" />
                <h2 className="text-base font-bold text-slate-900">Change Password</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwords.currentPassword}
                    onChange={(e) =>
                      setPasswords({ ...passwords, currentPassword: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="outline" loading={savingPassword}>
                  Update Password
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
