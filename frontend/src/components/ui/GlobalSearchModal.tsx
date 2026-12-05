'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  PackageSearch,
  GraduationCap,
  BookOpen,
  MessageSquare,
  X,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { Badge, statusBadgeVariant } from './Badge';
import type {
  AcademicRequestItem,
  CommunityPostItem,
  LostFoundItem,
  SharedResource,
} from '@/lib/types';

interface SearchResults {
  lostFound: LostFoundItem[];
  academicRequests: AcademicRequestItem[];
  resources: SharedResource[];
  communityPosts: CommunityPostItem[];
}

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [department, setDepartment] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [semester, setSemester] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (scope !== 'all') params.set('scope', scope);
        if (department.trim()) params.set('department', department.trim());
        if (courseCode.trim()) params.set('courseCode', courseCode.trim());
        if (semester.trim()) params.set('semester', semester.trim());

        const data = await apiRequest<SearchResults>(`/search?${params.toString()}`);
        setResults(data);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [open, query, scope, department, courseCode, semester]);

  if (!open) return null;

  const totalCount =
    (results?.lostFound.length || 0) +
    (results?.academicRequests.length || 0) +
    (results?.resources.length || 0) +
    (results?.communityPosts.length || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-12 sm:pt-20 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <Search className="h-5 w-5 text-indigo-600" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lost items, CS-301 past papers, lecture notes, community posts..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              showFilters
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'lost-found', label: 'Lost & Found' },
            { id: 'academic', label: 'Academic Help' },
            { id: 'resources', label: 'Resources' },
            { id: 'community', label: 'Community' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setScope(tab.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                scope === tab.id
                  ? 'bg-navy-700 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:grid-cols-3">
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department (e.g. Computer Science)"
              className="input-field py-2 text-xs"
            />
            <input
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Course code (e.g. CS-301)"
              className="input-field py-2 text-xs font-mono"
            />
            <input
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="Semester (e.g. Semester 6)"
              className="input-field py-2 text-xs"
            />
          </div>
        )}

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Searching across campus modules...
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No matching records found. Try adjusting keywords or filters.
            </div>
          ) : (
            <>
              {results && results.lostFound.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <PackageSearch className="h-3.5 w-3.5 text-indigo-600" /> Lost & Found
                  </h4>
                  <div className="space-y-1.5">
                    {results.lostFound.map((item) => (
                      <Link
                        key={item._id}
                        href={`/lost-found/${item._id}`}
                        onClick={onClose}
                        className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">{item.location}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(item.status)}>{item.status}</Badge>
                          <ArrowRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results && results.academicRequests.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <GraduationCap className="h-3.5 w-3.5 text-indigo-600" /> Academic Requests
                  </h4>
                  <div className="space-y-1.5">
                    {results.academicRequests.map((reqItem) => (
                      <Link
                        key={reqItem._id}
                        href={`/academic-help/${reqItem._id}`}
                        onClick={onClose}
                        className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {reqItem.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            <span className="font-mono font-semibold text-indigo-700">
                              {reqItem.courseCode}
                            </span>{' '}
                            • {reqItem.resourceType} • {reqItem.department}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(reqItem.status)}>
                            {reqItem.status}
                          </Badge>
                          <ArrowRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results && results.resources.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <BookOpen className="h-3.5 w-3.5 text-indigo-600" /> Resource Library
                  </h4>
                  <div className="space-y-1.5">
                    {results.resources.map((res) => (
                      <Link
                        key={res._id}
                        href={`/resources?search=${encodeURIComponent(res.courseCode)}`}
                        onClick={onClose}
                        className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {res.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            <span className="font-mono font-semibold text-indigo-700">
                              {res.courseCode}
                            </span>{' '}
                            • {res.downloadsCount} downloads
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {results && results.communityPosts.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <MessageSquare className="h-3.5 w-3.5 text-indigo-600" /> Community Feed
                  </h4>
                  <div className="space-y-1.5">
                    {results.communityPosts.map((post) => (
                      <Link
                        key={post._id}
                        href={`/community/${post._id}`}
                        onClick={onClose}
                        className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {post.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">{post.category}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
