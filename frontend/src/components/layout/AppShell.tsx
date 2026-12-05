'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  PackageSearch,
  GraduationCap,
  BookOpen,
  Users,
  Mail,
  Bell,
  FileText,
  UserCircle,
  Settings,
  ShieldAlert,
  Search,
  Menu,
  X,
  LogOut,
  Shield,
  Sparkles,
  LogIn,
  Plus,
  ChevronDown,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useSocket } from '@/components/providers/SocketProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { apiRequest } from '@/lib/api';
import type { UserProfile } from '@/lib/types';
import { GlobalSearchModal } from '@/components/ui/GlobalSearchModal';
import { Button } from '@/components/ui/Button';
import { cn, getInitials } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/lost-found', label: 'Lost & Found', icon: PackageSearch },
  { href: '/academic-help', label: 'Academic Help', icon: GraduationCap },
  { href: '/resources', label: 'Resources Library', icon: BookOpen },
  { href: '/community', label: 'Community', icon: Users },
  { href: '/messages', label: 'Messages', icon: Mail, badgeKey: 'messages' as const },
  { href: '/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' as const },
  { href: '/my-posts', label: 'My Posts', icon: FileText },
  { href: '/profile', label: 'Profile', icon: UserCircle },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const { user, setUser, setSocketToken, logout } = useAuth();
  const { unreadMessages, unreadNotifications, connected } = useSocket();
  const { toast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [quickSigningIn, setQuickSigningIn] = useState(false);

  const handleToggleAnonymousDefault = async () => {
    if (!user) return;
    const nextVal = !user.defaultAnonymousMode;
    try {
      const data = await apiRequest<{ user: UserProfile }>('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({ defaultAnonymousMode: nextVal }),
      });
      setUser(data.user);
      toast({
        variant: 'info',
        title: nextVal ? 'Anonymous Mode ON by default' : 'Identified Mode ON by default',
        description: nextVal
          ? 'New posts and requests will default to Anonymous Student.'
          : `New posts will show your profile (${data.user.name}).`,
      });
    } catch {
      toast({ variant: 'error', title: 'Could not update posting mode' });
    }
  };

  const handleQuickDemoSignIn = async () => {
    setQuickSigningIn(true);
    try {
      const data = await apiRequest<{ user: UserProfile; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'sheran.shah@bahria.edu.pk',
          password: 'Sheran123!',
        }),
      });
      setUser(data.user);
      setSocketToken(data.token);
      toast({
        variant: 'success',
        title: `Signed in as ${data.user.name}`,
        description: 'You can now post, claim items, share resources, and message peers.',
      });
    } catch {
      router.push('/login');
    } finally {
      setQuickSigningIn(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-3 overflow-y-auto" aria-label="Primary Navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href ||
          (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
        const badgeCount =
          item.badgeKey === 'messages'
            ? unreadMessages
            : item.badgeKey === 'notifications'
            ? unreadNotifications
            : 0;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onItemClick}
            className={cn(
              'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
              active
                ? 'bg-navy-700 text-white shadow-sm shadow-navy-700/20'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            <span className="flex items-center gap-3">
              <Icon
                className={cn(
                  'h-[18px] w-[18px] transition-colors',
                  active ? 'text-indigo-200' : 'text-slate-400 group-hover:text-indigo-600'
                )}
              />
              {item.label}
            </span>
            {badgeCount > 0 && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-bold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-600 text-white'
                )}
              >
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </Link>
        );
      })}

      {user?.role === 'admin' && (
        <div className="pt-3 mt-3 border-t border-slate-200/80">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Administration
          </p>
          <Link
            href="/admin"
            onClick={onItemClick}
            className={cn(
              'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
              pathname.startsWith('/admin')
                ? 'bg-navy-900 text-white shadow-sm'
                : 'text-navy-800 bg-indigo-50/70 hover:bg-indigo-100'
            )}
          >
            <ShieldAlert className="h-[18px] w-[18px]" />
            Admin Dashboard
          </Link>
        </div>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/90 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-navy-900">
                CampusConnect
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                University Hub
              </span>
            </div>
          </Link>
        </div>

        {renderNavLinks()}

        {/* Sidebar Footer User Card */}
        <div className="border-t border-slate-100 p-3">
          {user ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
              <div className="flex items-center gap-2.5">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-700 text-xs font-bold text-white">
                    {getInitials(user.name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
                  <p className="truncate text-[11px] text-slate-500">{user.university}</p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleAnonymousDefault}
                  title="Click to switch default posting mode"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors cursor-pointer ${
                    user.defaultAnonymousMode
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <Shield className="h-3 w-3" />
                  {user.defaultAnonymousMode ? 'Mode: Anonymous' : 'Mode: Public'}
                </button>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-white hover:text-rose-600 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                className="w-full"
                size="sm"
                loading={quickSigningIn}
                onClick={handleQuickDemoSignIn}
              >
                <UserCheck className="h-4 w-4" /> Continue as Sheran Shah
              </Button>
              <Link href="/login" className="block">
                <Button variant="outline" className="w-full" size="sm">
                  <LogIn className="h-4 w-4" /> Sign In / Register
                </Button>
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-elevated">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <span className="text-base font-extrabold text-navy-900">CampusConnect</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            {user && (
              <div className="border-t border-slate-100 p-4">
                <Button variant="outline" className="w-full" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" /> Sign Out
                </Button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2 text-sm text-slate-500 transition-colors hover:border-indigo-300 hover:bg-white"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  Search lost items, past papers, courses, posts...
                </span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Global + Create Quick Menu */}
            <div className="relative">
              <Button
                size="sm"
                onClick={() => setCreateMenuOpen((v) => !v)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Quick Create</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </Button>
              {createMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setCreateMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-elevated">
                    {[
                      { label: 'Report Lost Item', href: '/lost-found?new=lost' },
                      { label: 'Report Found Item', href: '/lost-found?new=found' },
                      { label: 'Request Past Paper / Help', href: '/academic-help?new=Past+Paper' },
                      { label: 'Share Study Resource', href: '/resources?new=1' },
                      { label: 'Write Community Post', href: '/community' },
                    ].map((action) => (
                      <Link
                        key={action.label}
                        href={action.href}
                        onClick={() => setCreateMenuOpen(false)}
                        className="block rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {action.label}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>

            {user && (
              <>
                <span
                  title={connected ? 'Live updates connected' : 'Connecting real-time channel'}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      connected ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                  {connected ? 'Live' : 'Syncing'}
                </span>

                <Link
                  href="/messages"
                  className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
                  aria-label="Messages"
                >
                  <Mail className="h-4 w-4" />
                  {unreadMessages > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                      {unreadMessages}
                    </span>
                  )}
                </Link>

                <Link
                  href="/notifications"
                  className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-indigo-200 hover:text-indigo-700"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {unreadNotifications}
                    </span>
                  )}
                </Link>
              </>
            )}

            {!user && (
              <Link href="/login">
                <Button size="sm">Sign In</Button>
              </Link>
            )}
          </div>
        </header>

        {/* Unverified Email Banner */}
        {user && !user.isEmailVerified && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6 flex flex-wrap items-center justify-between gap-2">
            <span>
              Your university email (<strong>{user.email}</strong>) is pending verification.
            </span>
            <Link
              href="/settings"
              className="font-semibold text-amber-950 underline hover:text-indigo-700"
            >
              Verify in Settings
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
