import React from 'react';
import Link from 'next/link';
import { Shield, CheckCircle2 } from 'lucide-react';
import type { PublicAuthor } from '@/lib/types';
import { getInitials } from '@/lib/utils';

export function UserBadge({
  author,
  subtitle,
  compact = false,
}: {
  author: PublicAuthor;
  subtitle?: string;
  compact?: boolean;
}) {
  if (author.isAnonymous || !author._id) {
    return (
      <div className="inline-flex items-center gap-2.5">
        <div
          className={cnSize(compact)}
          title="Identity protected in Anonymous Mode"
        >
          <Shield className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-slate-800">
              {author.name || 'Anonymous Student'}
            </span>
            <span className="rounded-full bg-navy-900/5 px-1.5 py-0.5 text-[10px] font-semibold text-navy-800">
              Anonymous
            </span>
          </div>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
    );
  }

  return (
    <Link
      href={`/profile/${author._id}`}
      className="group inline-flex items-center gap-2.5 text-left"
    >
      {author.avatarUrl ? (
        <img
          src={author.avatarUrl}
          alt={author.name}
          className={`${compact ? 'h-7 w-7' : 'h-9 w-9'} rounded-full object-cover ring-1 ring-slate-200`}
        />
      ) : (
        <div
          className={`${
            compact ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs'
          } flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700 ring-1 ring-indigo-200`}
        >
          {getInitials(author.name)}
        </div>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
            {author.name}
          </span>
          {author.isVerified && (
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-indigo-600"
              aria-label="Verified University Student"
            />
          )}
        </div>
        <p className="truncate text-xs text-slate-500">
          {subtitle || [author.department, author.university].filter(Boolean).join(' • ')}
        </p>
      </div>
    </Link>
  );
}

function cnSize(compact: boolean) {
  return `${
    compact ? 'h-7 w-7' : 'h-9 w-9'
  } flex shrink-0 items-center justify-center rounded-full bg-navy-900 text-white`;
}
