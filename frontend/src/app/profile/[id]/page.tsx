'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Mail, Award, BookOpen, PackageCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { getInitials } from '@/lib/utils';

interface PublicProfile {
  _id: string;
  name: string;
  university: string;
  department: string | null;
  degreeProgram: string;
  semester: string | null;
  email: string | null;
  bio: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  stats: { helpfulCount: number; resourcesShared: number; itemsRecovered: number };
}

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ profile: PublicProfile }>(`/users/${id}`)
      .then((res) => setProfile(res.profile))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleMessage = async () => {
    if (!user || !profile) {
      router.push('/login');
      return;
    }
    const data = await apiRequest<{ conversation: { _id: string } }>(
      '/messages/conversations',
      {
        method: 'POST',
        body: JSON.stringify({
          contextType: 'direct',
          recipientUserId: profile._id,
          senderIsAnonymous: false,
        }),
      }
    );
    router.push(`/messages?conversation=${data.conversation._id}`);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        {loading ? (
          <div className="surface-card p-8 text-center text-sm text-slate-500">
            Loading student profile...
          </div>
        ) : !profile ? (
          <div className="surface-card p-8 text-center text-sm text-slate-500">
            Student profile unavailable.
          </div>
        ) : (
          <div className="surface-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-700 text-lg font-bold text-white">
                    {getInitials(profile.name)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-extrabold text-slate-900">{profile.name}</h1>
                    {profile.isEmailVerified && (
                      <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                    )}
                  </div>
                  <p className="text-sm text-slate-600">{profile.university}</p>
                  <p className="text-xs text-slate-500">
                    {[profile.degreeProgram, profile.department, profile.semester]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                </div>
              </div>

              {user && user._id !== profile._id && (
                <Button size="sm" onClick={handleMessage}>
                  <Mail className="h-4 w-4" /> Message Student
                </Button>
              )}
            </div>

            {profile.bio && (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700 border border-slate-100">
                {profile.bio}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-5 text-center">
              <div className="rounded-xl bg-slate-50 p-3">
                <Award className="mx-auto h-5 w-5 text-indigo-600" />
                <p className="mt-1 font-mono text-lg font-bold">{profile.stats.helpfulCount}</p>
                <p className="text-[11px] text-slate-500">Helpful Votes</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <BookOpen className="mx-auto h-5 w-5 text-emerald-600" />
                <p className="mt-1 font-mono text-lg font-bold">{profile.stats.resourcesShared}</p>
                <p className="text-[11px] text-slate-500">Resources</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <PackageCheck className="mx-auto h-5 w-5 text-sky-600" />
                <p className="mt-1 font-mono text-lg font-bold">{profile.stats.itemsRecovered}</p>
                <p className="text-[11px] text-slate-500">Recovered</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
