'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params?.get('token') || '';
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your university email...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }

    apiRequest<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        await refreshUser();
        setStatus('success');
        setMessage(res.message);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(
          err instanceof ApiError ? err.message : 'Verification link is invalid or expired.'
        );
      });
  }, [token, refreshUser]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="surface-card max-w-md w-full p-8 text-center space-y-4">
        {status === 'loading' && (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-indigo-600" />
        )}
        {status === 'success' && (
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        )}
        {status === 'error' && (
          <AlertCircle className="mx-auto h-12 w-12 text-rose-600" />
        )}
        <h1 className="text-xl font-bold text-slate-900">
          {status === 'loading'
            ? 'Verifying Email'
            : status === 'success'
            ? 'University Email Verified'
            : 'Verification Failed'}
        </h1>
        <p className="text-sm text-slate-600">{message}</p>
        <Link href="/dashboard" className="inline-block pt-2">
          <Button>Go to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading verification...
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
