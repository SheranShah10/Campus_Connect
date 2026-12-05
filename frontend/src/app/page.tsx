'use client';

import React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  PackageSearch,
  GraduationCap,
  ShieldCheck,
  MessageSquare,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  BellRing,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-navy-900">
              CampusConnect
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <Link href="/lost-found" className="hover:text-indigo-700 transition-colors">
              Lost & Found
            </Link>
            <Link href="/academic-help" className="hover:text-indigo-700 transition-colors">
              Academic Help
            </Link>
            <Link href="/resources" className="hover:text-indigo-700 transition-colors">
              Resource Library
            </Link>
            <Link href="/community" className="hover:text-indigo-700 transition-colors">
              Community
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link href="/dashboard">
                <Button size="sm">
                  Open Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Join Campus</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-indigo-50/60 via-white to-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <ShieldCheck className="h-4 w-4" />
              Verified University Community Platform
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-navy-950 sm:text-6xl leading-[1.08]">
              Every student connected.{' '}
              <span className="bg-gradient-to-r from-navy-700 via-indigo-600 to-sky-600 bg-clip-text text-transparent">
                Every resource within reach.
              </span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed">
              Recover lost belongings with private ownership verification, request past papers and
              study guides from peers, and collaborate openly — or with genuine cryptographic
              anonymity.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href={user ? '/dashboard' : '/login'}>
                <Button size="lg" className="px-7">
                  {user ? 'Go to Student Dashboard' : 'Explore Live Campus Hub'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/lost-found">
                <Button variant="outline" size="lg">
                  Browse Lost & Found
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> .edu / .ac.* Email Verified
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-indigo-600" /> True Anonymous Posting & Messaging
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BellRing className="h-4 w-4 text-sky-600" /> Real-time Match & Reply Alerts
              </span>
            </div>
          </div>

          {/* Bento Showcase Grid */}
          <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="surface-card-hover p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-100">
                <PackageSearch className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Smart Lost & Found</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Report lost or found items with photo proof, private finder verification questions,
                automatic Lost/Found match detection, and sensitive info redaction.
              </p>
              <Link
                href="/lost-found"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
              >
                Open Lost & Found <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-card-hover p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Academic Help & Past Papers</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Request course notes, lab manuals, and past exam papers by course code. Peers
                upload verified PDF/DOCX/PPTX files straight into a searchable Resource Library.
              </p>
              <Link
                href="/academic-help"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
              >
                Browse Academic Help <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-card-hover p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <MessageSquare className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Anonymous-Safe Messaging</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Coordinate item handoffs or study questions in real time via Socket.IO without
                exposing phone numbers, emails, or anonymous poster identities.
              </p>
              <Link
                href="/community"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
              >
                Explore Community <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-50 border-t border-slate-200/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <BookOpen className="h-4 w-4 text-indigo-600" />
            CampusConnect — Built for Trusted Student Communities
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-500">
            <Link href="/dashboard" className="hover:text-slate-800">
              Dashboard
            </Link>
            <Link href="/resources" className="hover:text-slate-800">
              Resources
            </Link>
            <Link href="/login" className="hover:text-slate-800">
              Demo Access
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
