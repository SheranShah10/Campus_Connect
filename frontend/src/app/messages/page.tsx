'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Mail, Send, Shield, Lock } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useSocket } from '@/components/providers/SocketProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime, getInitials } from '@/lib/utils';
import type { ChatMessage, ConversationItem } from '@/lib/types';

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialConvId = searchParams?.get('conversation') ?? null;
  const { user } = useAuth();
  const { socket, refreshCounts } = useSocket();
  const { toast } = useToast();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ conversations: ConversationItem[] }>(
        '/messages/conversations'
      );
      setConversations(data.conversations);
      if (!selectedId && data.conversations.length > 0) {
        setSelectedId(initialConvId || data.conversations[0]._id);
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedId, initialConvId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string) => {
      try {
        const data = await apiRequest<{ messages: ChatMessage[] }>(
          `/messages/conversations/${convId}/messages`
        );
        setMessages(data.messages);
        setConversations((prev) =>
          prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
        );
        refreshCounts();
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      } catch {
        setMessages([]);
      }
    },
    [refreshCounts]
  );

  useEffect(() => {
    if (selectedId && user) {
      loadMessages(selectedId);
      socket?.emit('conversation:join', selectedId);
    }
  }, [selectedId, user, loadMessages, socket]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: { conversationId: string; message: ChatMessage }) => {
      if (payload.conversationId === selectedId) {
        setMessages((prev) => [...prev, payload.message]);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
      loadConversations();
    };
    socket.on('message:new', handler);
    return () => {
      socket.off('message:new', handler);
    };
  }, [socket, selectedId, loadConversations]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setSending(true);
    try {
      const data = await apiRequest<{ message: ChatMessage }>(
        `/messages/conversations/${selectedId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ body: draft }),
        }
      );
      setMessages((prev) => [...prev, data.message]);
      setDraft('');
      loadConversations();
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Message failed',
        description: err instanceof ApiError ? err.message : 'Unable to send message.',
      });
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c._id === selectedId) || null;

  return (
    <AppShell>
      {!user ? (
        <EmptyState
          icon={<Mail className="h-6 w-6" />}
          title="Sign in to access CampusConnect Messaging"
          description="Communicate securely regarding Lost & Found claims or academic requests without exposing personal contact details."
          action={
            <Link href="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Messages</h1>
              <p className="text-xs text-slate-500">
                Real-time private threads — anonymous posters remain fully protected.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Lock className="h-3.5 w-3.5" /> Private &amp; Anonymous-Safe
            </span>
          </div>

          <div className="surface-card grid h-[72vh] min-h-[480px] grid-cols-1 overflow-hidden md:grid-cols-3">
            {/* Conversation List */}
            <div className="border-r border-slate-200/80 overflow-y-auto">
              <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Conversations ({conversations.length})
              </div>
              {loading ? (
                <div className="p-4 text-xs text-slate-500">Loading inbox...</div>
              ) : conversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No conversations yet. Click &ldquo;Message Reporter&rdquo; on any item or post to
                  start chatting.
                </div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv._id}
                    onClick={() => setSelectedId(conv._id)}
                    className={`w-full border-b border-slate-100 px-4 py-3.5 text-left transition-colors ${
                      selectedId === conv._id ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {conv.peer?.isAnonymous ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">
                            <Shield className="h-4 w-4" />
                          </div>
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                            {getInitials(conv.peer?.name || 'U')}
                          </div>
                        )}
                        <span className="truncate text-sm font-bold text-slate-900">
                          {conv.peer?.name || 'Student'}
                        </span>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    {conv.contextTitle && (
                      <p className="mt-1 truncate text-[11px] font-semibold text-indigo-700">
                        {conv.contextTitle}
                      </p>
                    )}
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {conv.lastMessageText || 'Conversation opened'}
                    </p>
                  </button>
                ))
              )}
            </div>

            {/* Active Chat Window */}
            <div className="flex flex-col md:col-span-2 bg-slate-50/40">
              {!activeConv ? (
                <div className="flex flex-1 items-center justify-center p-6 text-sm text-slate-400">
                  Select a conversation to view messages
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-slate-900">
                          {activeConv.peer?.name}
                        </h2>
                        {activeConv.peer?.isAnonymous && (
                          <span className="rounded-full bg-navy-900/5 px-2 py-0.5 text-[10px] font-semibold text-navy-800">
                            Identity Protected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {activeConv.contextTitle} • Participating as{' '}
                        <strong>{activeConv.myRole.alias}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-3">
                    {messages.map((m) => (
                      <div
                        key={m._id}
                        className={`flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            m.isMine
                              ? 'bg-navy-700 text-white'
                              : 'bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                        </div>
                        <span className="mt-1 text-[10px] text-slate-400">
                          {m.isMine ? 'You' : m.senderAlias} • {formatRelativeTime(m.createdAt)}
                        </span>
                      </div>
                    ))}
                    <div ref={bottomRef} />
                  </div>

                  <form
                    onSubmit={handleSend}
                    className="flex items-center gap-2 border-t border-slate-200/80 bg-white p-3.5"
                  >
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a message..."
                      className="input-field"
                    />
                    <Button type="submit" loading={sending} disabled={!draft.trim()}>
                      <Send className="h-4 w-4" /> Send
                    </Button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="p-8 text-sm text-slate-500">Loading messages...</div>
        </AppShell>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
