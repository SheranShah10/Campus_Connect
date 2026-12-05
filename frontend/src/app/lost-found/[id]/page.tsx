'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  ShieldCheck,
  MessageSquare,
  Flag,
  CheckCircle2,
  XCircle,
  Trash2,
  Lock,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ReportModal } from '@/components/ui/ReportModal';
import { UserBadge } from '@/components/ui/UserBadge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatShortDate } from '@/lib/utils';
import type { LostFoundItem } from '@/lib/types';

export default function LostFoundDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [item, setItem] = useState<LostFoundItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [claimMessage, setClaimMessage] = useState('');
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [isAnonymousClaim, setIsAnonymousClaim] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadItem = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ item: LostFoundItem }>(`/lost-found/${id}`);
      setItem(data.item);
    } catch {
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  const handleStatusChange = async (status: 'Lost' | 'Found' | 'Claimed' | 'Returned') => {
    if (!item) return;
    try {
      const data = await apiRequest<{ item: LostFoundItem }>(`/lost-found/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setItem(data.item);
      toast({ variant: 'success', title: `Item marked as ${status}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to update status.',
      });
    }
  };

  const handleDelete = async () => {
    if (!item || !confirm('Delete this Lost & Found report permanently?')) return;
    try {
      await apiRequest(`/lost-found/${item._id}`, { method: 'DELETE' });
      toast({ variant: 'success', title: 'Report deleted' });
      router.push('/lost-found');
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Error deleting report.',
      });
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSubmitting(true);
    try {
      const formattedAnswers = (item.verificationQuestions || []).map((q, idx) => ({
        question: q.question,
        answer: answers[idx] || '',
      }));

      const data = await apiRequest<{ item: LostFoundItem }>(`/lost-found/${item._id}/claim`, {
        method: 'POST',
        body: JSON.stringify({
          message: claimMessage,
          isAnonymousClaim,
          answers: formattedAnswers,
        }),
      });
      setItem(data.item);
      setClaimModalOpen(false);
      setClaimMessage('');
      toast({
        variant: 'success',
        title: 'Ownership claim submitted!',
        description: 'The poster has been notified to review your verification answers.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Claim failed',
        description: err instanceof ApiError ? err.message : 'Please sign in first.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'approved' | 'rejected') => {
    if (!item) return;
    try {
      const data = await apiRequest<{ item: LostFoundItem }>(
        `/lost-found/${item._id}/claims/${claimId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      );
      setItem(data.item);
      toast({ variant: 'success', title: `Claim ${decision}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Unable to review claim.',
      });
    }
  };

  const handleStartMessage = async () => {
    if (!user || !item) {
      router.push('/login');
      return;
    }
    try {
      const data = await apiRequest<{ conversation: { _id: string } }>(
        '/messages/conversations',
        {
          method: 'POST',
          body: JSON.stringify({
            contextType: 'lost-found',
            contextId: item._id,
            senderIsAnonymous: user.defaultAnonymousMode,
          }),
        }
      );
      router.push(`/messages?conversation=${data.conversation._id}`);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Unable to open chat',
        description: err instanceof ApiError ? err.message : 'Try again shortly.',
      });
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          href="/lost-found"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lost &amp; Found
        </Link>

        {loading ? (
          <CardSkeleton />
        ) : !item ? (
          <div className="surface-card p-10 text-center text-sm text-slate-500">
            Lost &amp; Found report not found.
          </div>
        ) : (
          <>
            <div className="surface-card overflow-hidden">
              {item.imageUrl && (
                <div className="max-h-96 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-contain mx-auto"
                  />
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                      {item.approvalStatus === 'pending' && (
                        <Badge variant="amber">Pending Admin Approval</Badge>
                      )}
                      {item.approvalStatus === 'rejected' && (
                        <Badge variant="rose">Rejected by Admin</Badge>
                      )}
                      <Badge variant="default" className="capitalize">
                        {item.category}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        Reported {formatShortDate(item.createdAt)}
                      </span>
                    </div>
                    <h1 className="text-2xl font-extrabold text-slate-900">{item.title}</h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isMine && (
                      <>
                        <Button variant="outline" size="sm" onClick={handleStartMessage}>
                          <MessageSquare className="h-4 w-4" /> Message Reporter
                        </Button>
                        {item.status !== 'Returned' && (
                          <Button size="sm" onClick={() => setClaimModalOpen(true)}>
                            <ShieldCheck className="h-4 w-4" />
                            {item.type === 'found' ? 'Claim Item' : 'I Found This'}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setReportOpen(true)}
                          title="Report inappropriate content"
                        >
                          <Flag className="h-4 w-4 text-slate-400" />
                        </Button>
                      </>
                    )}
                    {item.isMine && (
                      <>
                        {item.status !== 'Returned' && (
                          <Button
                            size="sm"
                            onClick={() => handleStatusChange('Returned')}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Mark as Returned
                          </Button>
                        )}
                        <Button variant="danger" size="sm" onClick={handleDelete}>
                          <Trash2 className="h-4 w-4" /> Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                  {item.description}
                </p>

                <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-3 text-xs">
                  <div>
                    <span className="block font-semibold uppercase tracking-wider text-slate-400">
                      Location
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 font-semibold text-slate-800">
                      <MapPin className="h-3.5 w-3.5 text-indigo-600" /> {item.location}
                    </span>
                  </div>
                  <div>
                    <span className="block font-semibold uppercase tracking-wider text-slate-400">
                      {item.type === 'lost' ? 'Date Lost' : 'Date Found'}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                      {formatShortDate(item.dateOccurred)}
                    </span>
                  </div>
                  <div>
                    <span className="block font-semibold uppercase tracking-wider text-slate-400">
                      Contact Preference
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Lock className="h-3.5 w-3.5 text-indigo-600" /> {item.contactPreference}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                  <UserBadge
                    author={item.author}
                    subtitle={item.isAnonymous ? 'Identity protected via Anonymous Mode' : undefined}
                  />
                </div>
              </div>
            </div>

            {/* Claims Review Section (Visible to Owner or Claimant) */}
            {item.claims && item.claims.length > 0 && (
              <div className="surface-card p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Ownership Claims &amp; Verification ({item.claims.length})
                </h2>
                <div className="space-y-3">
                  {item.claims.map((claim) => (
                    <div
                      key={claim._id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <UserBadge author={claim.claimant} compact />
                        <Badge variant={statusBadgeVariant(claim.status)}>
                          {claim.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-700">{claim.message}</p>

                      {claim.answers && claim.answers.length > 0 && (
                        <div className="space-y-1.5 rounded-lg bg-white p-3 border border-slate-200 text-xs">
                          {claim.answers.map((ans, idx) => (
                            <div key={idx}>
                              <span className="font-semibold text-slate-600">{ans.question}</span>
                              <p className="text-slate-900 font-medium">{ans.answer}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {item.isMine && claim.status === 'pending' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleReviewClaim(claim._id, 'approved')}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Verify &amp; Approve Claim
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReviewClaim(claim._id, 'rejected')}
                          >
                            <XCircle className="h-4 w-4" /> Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Claim Modal */}
      {item && (
        <Modal
          open={claimModalOpen}
          onClose={() => setClaimModalOpen(false)}
          title={item.type === 'found' ? 'Claim This Item' : 'Report You Found This Item'}
          subtitle="Provide proof or answer the finder's verification questions privately."
        >
          <form onSubmit={handleClaimSubmit} className="space-y-4">
            {(item.verificationQuestions || []).map((q, idx) => (
              <div key={idx}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {q.question}
                </label>
                <input
                  required
                  value={answers[idx] || ''}
                  onChange={(e) => setAnswers({ ...answers, [idx]: e.target.value })}
                  placeholder="Your answer..."
                  className="input-field"
                />
              </div>
            ))}
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verification Details / Handoff Message
              </label>
              <textarea
                required
                rows={3}
                value={claimMessage}
                onChange={(e) => setClaimMessage(e.target.value)}
                placeholder="Describe unique identifying marks or where/when it can be verified..."
                className="input-field"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isAnonymousClaim}
                onChange={(e) => setIsAnonymousClaim(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              Submit claim anonymously
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setClaimModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Submit Verification
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {item && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="lost-found"
          targetId={item._id}
          targetTitle={item.title}
        />
      )}
    </AppShell>
  );
}
