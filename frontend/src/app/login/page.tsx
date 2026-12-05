'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, Lock, Mail, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import type { UserProfile } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { setUser, setSocketToken } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ user: UserProfile; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setUser(data.user);
      setSocketToken(data.token);
      toast({
        variant: 'success',
        title: `Welcome back, ${data.user.name}!`,
        description: `Signed in as ${data.user.role === 'admin' ? 'Administrator' : 'Student'}.`,
      });
      router.push(data.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-navy-900">
            CampusConnect
          </span>
        </Link>

        <div className="surface-card p-7 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Sign in to CampusConnect</h1>
            <p className="mt-1 text-sm text-slate-500">
              Use your verified university email to access your campus community.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                University Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@stanford.edu"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              Sign In <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Instant Demo Access */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              One-Click Access
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => performLogin('sheran.shah@bahria.edu.pk', 'Sheran123!')}
                className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2.5 text-left text-xs transition-colors hover:border-indigo-400 hover:bg-indigo-100/70"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-indigo-700" />
                <div>
                  <span className="block font-bold text-navy-900">Sheran Shah</span>
                  <span className="block text-[11px] text-indigo-700">Bahria University</span>
                </div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => performLogin('admin@campusconnect.edu', 'AdminPass123!')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-navy-700" />
                <div>
                  <span className="block font-bold text-slate-900">Admin Portal</span>
                  <span className="block text-[11px] text-slate-500">Platform Management</span>
                </div>
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            New to CampusConnect?{' '}
            <Link href="/register" className="font-semibold text-indigo-700 hover:underline">
              Create a student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
