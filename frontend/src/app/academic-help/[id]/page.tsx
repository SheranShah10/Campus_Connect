'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  Flag,
  MessageSquare,
  Paperclip,
  Shield,
  Star,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError, uploadDocumentFile } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ReportModal } from '@/components/ui/ReportModal';
import { UserBadge } from '@/components/ui/UserBadge';
import { CardSkeleton } from '@/components/ui/Skeleton';
import { formatFileSize, formatRelativeTime, formatShortDate } from '@/lib/utils';
import type { AcademicRequestItem, FileAttachment } from '@/lib/types';

export default function AcademicDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [request, setRequest] = useState<AcademicRequestItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<FileAttachment[]>([]);
  const [replyAnonymous, setReplyAnonymous] = useState(false);
  const [shareToLibrary, setShareToLibrary] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadRequest = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ request: AcademicRequestItem }>(
        `/academic-requests/${id}`
      );
      setRequest(data.request);
    } catch {
      setRequest(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadDocumentFile(file);
      setReplyAttachments((prev) => [...prev, uploaded]);
      toast({ variant: 'success', title: `Uploaded ${uploaded.originalName}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Upload failed',
        description: err instanceof ApiError ? err.message : 'Unsupported file.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !request) {
      router.push('/login');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest<{ request: AcademicRequestItem }>(
        `/academic-requests/${request._id}/responses`,
        {
          method: 'POST',
          body: JSON.stringify({
            message: replyText,
            attachments: replyAttachments,
            isAnonymous: replyAnonymous,
            shareToLibrary,
          }),
        }
      );
      setRequest(data.request);
      setReplyText('');
      setReplyAttachments([]);
      toast({
        variant: 'success',
        title: 'Response posted!',
        description:
          replyAttachments.length > 0 && shareToLibrary
            ? 'Your uploaded file was also archived in the Resource Library.'
            : undefined,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not post response',
        description: err instanceof ApiError ? err.message : 'Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status: 'Open' | 'In Progress' | 'Fulfilled' | 'Closed') => {
    if (!request) return;
    try {
      const data = await apiRequest<{ request: AcademicRequestItem }>(
        `/academic-requests/${request._id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );
      setRequest(data.request);
      toast({ variant: 'success', title: `Status updated to ${status}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Error updating status.',
      });
    }
  };

  const handleDelete = async () => {
    if (!request || !confirm('Delete this academic request?')) return;
    try {
      await apiRequest(`/academic-requests/${request._id}`, { method: 'DELETE' });
      toast({ variant: 'success', title: 'Request deleted' });
      router.push('/academic-help');
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Error deleting request.',
      });
    }
  };

  const handleHelpful = async (responseId: string) => {
    if (!user || !request) {
      router.push('/login');
      return;
    }
    const data = await apiRequest<{ request: AcademicRequestItem }>(
      `/academic-requests/${request._id}/responses/${responseId}/helpful`,
      { method: 'POST' }
    );
    setRequest(data.request);
  };

  const handleRate = async (responseId: string, score?: number, accept?: boolean) => {
    if (!user || !request) return;
    const data = await apiRequest<{ request: AcademicRequestItem }>(
      `/academic-requests/${request._id}/responses/${responseId}/rate`,
      {
        method: 'POST',
        body: JSON.stringify({ score, accept }),
      }
    );
    setRequest(data.request);
    if (accept) toast({ variant: 'success', title: 'Marked as accepted & fulfilled!' });
  };

  const handleMessageRequester = async () => {
    if (!user || !request) {
      router.push('/login');
      return;
    }
    const data = await apiRequest<{ conversation: { _id: string } }>(
      '/messages/conversations',
      {
        method: 'POST',
        body: JSON.stringify({
          contextType: 'academic-request',
          contextId: request._id,
          senderIsAnonymous: user.defaultAnonymousMode,
        }),
      }
    );
    router.push(`/messages?conversation=${data.conversation._id}`);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          href="/academic-help"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Academic Help
        </Link>

        {loading ? (
          <CardSkeleton />
        ) : !request ? (
          <div className="surface-card p-10 text-center text-sm text-slate-500">
            Academic request not found.
          </div>
        ) : (
          <>
            <div className="surface-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                      {request.courseCode}
                    </span>
                    <Badge variant={statusBadgeVariant(request.status)}>{request.status}</Badge>
                    <Badge variant="default">{request.resourceType}</Badge>
                  </div>
                  <h1 className="text-2xl font-extrabold text-slate-900">{request.title}</h1>
                  <p className="text-xs font-medium text-slate-500">
                    {request.courseName} • {request.department} • {request.semester}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!request.isMine && (
                    <>
                      <Button variant="outline" size="sm" onClick={handleMessageRequester}>
                        <MessageSquare className="h-4 w-4" /> Message Requester
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
                        <Flag className="h-4 w-4 text-slate-400" />
                      </Button>
                    </>
                  )}

                  {request.isMine && (
                    <>
                      <select
                        value={request.status}
                        onChange={(e) =>
                          handleStatusChange(
                            e.target.value as 'Open' | 'In Progress' | 'Fulfilled' | 'Closed'
                          )
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <option value="Open">Status: Open</option>
                        <option value="In Progress">Status: In Progress</option>
                        <option value="Fulfilled">Status: Fulfilled</option>
                        <option value="Closed">Status: Closed</option>
                      </select>
                      <Button variant="danger" size="sm" onClick={handleDelete}>
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <p className="whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                {request.description}
              </p>

              {request.deadline && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
                  <Calendar className="h-3.5 w-3.5" /> Requested by{' '}
                  {formatShortDate(request.deadline)}
                </div>
              )}

              {request.attachments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Attached Reference Files
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {request.attachments.map((att, idx) => (
                      <a
                        key={idx}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>{att.originalName}</span>
                        <span className="text-slate-400">({formatFileSize(att.sizeBytes)})</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <UserBadge author={request.author} />
                <span className="text-xs text-slate-400">
                  Posted {formatRelativeTime(request.createdAt)}
                </span>
              </div>
            </div>

            {/* Responses List */}
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Peer Responses &amp; Shared Resources ({request.responses?.length || 0})
              </h2>

              {(request.responses || []).map((resp) => (
                <div
                  key={resp._id}
                  className={`surface-card p-5 space-y-4 ${
                    resp.isAcceptedAnswer ? 'border-emerald-300 ring-1 ring-emerald-200' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <UserBadge author={resp.responder} compact />
                    <div className="flex items-center gap-2">
                      {resp.isAcceptedAnswer && (
                        <Badge variant="emerald">
                          <CheckCircle2 className="h-3 w-3" /> Accepted Solution
                        </Badge>
                      )}
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(resp.createdAt)}
                      </span>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                    {resp.message}
                  </p>

                  {resp.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {resp.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{att.originalName}</span>
                          <span className="text-indigo-500">({formatFileSize(att.sizeBytes)})</span>
                        </a>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => handleHelpful(resp._id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          resp.hasVotedHelpful
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> Helpful ({resp.helpfulCount})
                      </button>

                      {/* 5-star rating */}
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleRate(resp._id, star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-0.5 hover:scale-110 transition-transform"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                star <= (resp.myRating || Math.round(resp.averageRating))
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-1 font-medium">
                          {resp.averageRating > 0 ? `${resp.averageRating} (${resp.ratingCount})` : 'Rate'}
                        </span>
                      </div>
                    </div>

                    {request.isMine && !resp.isAcceptedAnswer && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleRate(resp._id, undefined, true)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept &amp; Mark Fulfilled
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {/* Add Response Form */}
              {request.status !== 'Closed' && (
                <form onSubmit={handleSubmitResponse} className="surface-card p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Contribute Resource or Clarification
                  </h3>
                  <textarea
                    required
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Share study notes, explanation, or clarification questions..."
                    className="input-field"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300">
                      <Upload className="h-4 w-4 text-indigo-600" />
                      {uploading ? 'Uploading...' : 'Attach PDF / DOCX / PPTX / Image'}
                      <input
                        type="file"
                        accept=".pdf,.docx,.pptx,image/jpeg,image/png,image/webp"
                        onChange={handleUploadFile}
                        className="hidden"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={shareToLibrary}
                          onChange={(e) => setShareToLibrary(e.target.checked)}
                          className="accent-indigo-600"
                        />
                        Also publish file to Resource Library
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replyAnonymous}
                          onChange={(e) => setReplyAnonymous(e.target.checked)}
                          className="accent-indigo-600"
                        />
                        <Shield className="h-3.5 w-3.5 text-navy-700" /> Anonymous
                      </label>
                    </div>
                  </div>

                  {replyAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {replyAttachments.map((att, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                        >
                          {att.originalName}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <Button type="submit" loading={submitting}>
                      Post Response
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>

      {request && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          targetType="academic-request"
          targetId={request._id}
          targetTitle={request.title}
        />
      )}
    </AppShell>
  );
}
