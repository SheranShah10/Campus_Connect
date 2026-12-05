import React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant =
  | 'default'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'slate'
  | 'anonymous';

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-100 text-slate-700 border-slate-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  slate: 'bg-slate-900 text-white border-slate-800',
  anonymous: 'bg-navy-900/5 text-navy-900 border-navy-200',
};

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight',
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'Lost':
      return 'rose';
    case 'Found':
      return 'sky';
    case 'Claimed':
    case 'In Progress':
      return 'amber';
    case 'Returned':
    case 'Fulfilled':
    case 'approved':
    case 'resolved':
      return 'emerald';
    case 'Open':
      return 'indigo';
    case 'Closed':
    case 'rejected':
    case 'dismissed':
      return 'default';
    default:
      return 'default';
  }
}
