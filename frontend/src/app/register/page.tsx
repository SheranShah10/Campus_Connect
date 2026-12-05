'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, CheckCircle2, ArrowRight, ExternalLink, Phone } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import type { UserProfile } from '@/lib/types';

export default function RegisterPage() {
  const router = useRouter();
  const { setUser, setSocketToken } = useAuth();
  const { toast } = useToast();

  const [universityOptions, setUniversityOptions] = useState<string[]>([
    'Bahria University',
    'FAST NUCES',
    'NUST',
    'COMSATS University',
    'LUMS',
    'Stanford University',
    'Massachusetts Institute of Technology',
    'University of Oxford',
  ]);
  const [customUniversity, setCustomUniversity] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    university: 'Bahria University',
    department: 'Computer Science',
    degreeProgram: 'B.S. Computer Science',
    semester: 'Semester 6',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ domains: Array<{ domain: string; universityName: string }> }>('/auth/domains')
      .then((res) => {
        const names = Array.from(new Set(res.domains.map((d) => d.universityName)));
        if (names.length > 0) setUniversityOptions(names);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const selectedUniversity =
      form.university === '__other__' ? customUniversity.trim() : form.university;

    if (!selectedUniversity || selectedUniversity.length < 2) {
      setError('Please enter your university name.');
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{
        user: UserProfile;
        token: string;
        devVerificationUrl?: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          university: selectedUniversity,
        }),
      });

      setUser(data.user);
      setSocketToken(data.token);
      toast({
        variant: 'success',
        title: `Welcome to ${data.user.university}!`,
        description: 'You have been added to your university portal pool.',
      });

      if (data.devVerificationUrl) {
        setDevVerifyUrl(data.devVerificationUrl);
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-navy-900">
            CampusConnect
          </span>
        </Link>

        <div className="surface-card p-7 sm:p-8">
          {devVerifyUrl ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Verify Your University Email</h2>
              <p className="text-sm text-slate-600">
                Your account has been created in the <strong>{form.university}</strong> portal
                pool! Click below to verify <strong>{form.email}</strong>.
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <a
                  href={devVerifyUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                >
                  Verify University Email Now <ExternalLink className="h-4 w-4" />
                </a>
                <Button variant="outline" onClick={() => router.push('/dashboard')}>
                  Continue to Dashboard
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Create Student Account</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Choose your university to join its dedicated campus pool (e.g.,{' '}
                  <code className="font-mono text-xs text-indigo-700">@bahria.edu.pk</code>,{' '}
                  <code className="font-mono text-xs text-indigo-700">.edu</code>).
                </p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Full Name
                    </label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Sheran Shah"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      University Email
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@bahria.edu.pk"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Phone Number *
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="tel"
                        required
                        minLength={7}
                        value={form.phoneNumber}
                        onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                        placeholder="+92 300 1234567"
                        className="input-field pl-9"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Select University Portal Pool
                    </label>
                    <select
                      value={form.university}
                      onChange={(e) => setForm({ ...form, university: e.target.value })}
                      className="input-field"
                    >
                      {universityOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                      <option value="__other__">Other University (Specify)</option>
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500">
                      You will see Lost &amp; Found items, courses, and posts from students in
                      this university pool.
                    </p>
                  </div>

                  {form.university === '__other__' && (
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Custom University Name
                      </label>
                      <input
                        required
                        value={customUniversity}
                        onChange={(e) => setCustomUniversity(e.target.value)}
                        placeholder="Enter your university name"
                        className="input-field"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="••••••••"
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
                      Degree Program
                    </label>
                    <input
                      required
                      value={form.degreeProgram}
                      onChange={(e) => setForm({ ...form, degreeProgram: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <Button type="submit" loading={loading} className="w-full" size="lg">
                  Create Account <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-slate-500">
                Already registered?{' '}
                <Link href="/login" className="font-semibold text-indigo-700 hover:underline">
                  Sign in here
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
