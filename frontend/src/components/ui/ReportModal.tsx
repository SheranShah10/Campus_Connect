'use client';

import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { apiRequest, ApiError } from '@/lib/api';
import { useToast } from '@/components/providers/ToastProvider';

const REPORT_REASONS = [
  'Spam or misleading content',
  'Academic misconduct / plagiarism solicitation',
  'Harassment or inappropriate behavior',
  'Sensitive personal info or privacy violation',
  'Unsafe or suspicious file attachment',
  'Other policy violation',
];

export function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
  targetTitle,
}: {
  open: boolean;
  onClose: () => void;
  targetType: 'lost-found' | 'academic-request' | 'resource' | 'community-post' | 'user';
  targetId: string;
  targetTitle?: string;
}) {
  const { toast } = useToast();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, targetTitle, reason, details }),
      });
      toast({
        variant: 'success',
        title: 'Report submitted',
        description: 'Moderators will review this report shortly.',
      });
      setDetails('');
      onClose();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not submit report',
        description: err instanceof ApiError ? err.message : 'Please sign in first.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report Content or Abuse"
      subtitle="Help keep CampusConnect safe, trusted, and academically responsible."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {targetTitle && (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 border border-slate-200">
            Reporting: <span className="font-semibold text-slate-900">{targetTitle}</span>
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Reason
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="input-field"
          >
            {REPORT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Additional Context (Optional)
          </label>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share specific details for our moderation team..."
            className="input-field"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            <Flag className="h-4 w-4" /> Submit Report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
