'use client';

import { DASHBOARD_TAB_FEATURE_KEYS, ALWAYS_VISIBLE_TABS } from '../lib/dashboard-access';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import {
  ArrowLeft,
  Bot,
  Building2,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Smile,
  Sparkles,
  User,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCompanyContext } from '@/context/CompanyContext';
import { conversationsApi, type DirectMessage } from '@/lib/api';
import {
  inboxApi,
  unifiedInboxApi,
  type InboxActivity,
  type InboxLead,
  type InboxMessage,
  type UnifiedInboxCounts,
  type UnifiedInboxItem,
} from '@/lib/inbox-api';
import {
  getInboxSoundPreference,
  playNotificationSound,
  setInboxSoundPreference,
} from '@/lib/notification-sound';
import { cn } from '@/lib/utils';
import { useRealtimeConnection } from '@/hooks/useRealtimeConnection';
import { getConsumer } from '@/lib/cable';
import { mergeNativeMessages, type NativeMessage } from './native-messages';
import { useInboxViewport } from './useInboxViewport';
import EnterpriseSidebar from '../components/EnterpriseSidebar';
import MobileBottomNavigation from '../components/MobileBottomNavigation';
import DashboardToolbar from '../components/DashboardToolbar';
import ThemeToggle from '../components/ThemeToggle';
import { useCompanyDashboardData } from '../hooks/useCompanyDashboardData';
import { getFlatNavigationByContext } from '@/config/navigation';
import {
  getFeatureAccessEntry,
  isFeatureHiddenEntry,
  isFeatureLockedEntry,
} from '@/lib/feature-access';
import { SavedRepliesModal } from '@/app/chat/components/SavedRepliesModal';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';



function safeAttachmentUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

const EMPTY_COUNTS: UnifiedInboxCounts = { all: 0, unread: 0, waiting_reply: 0, archived: 0 };

type FilterType = 'all' | 'unread' | 'waiting_reply' | 'archived';
type ChannelFilter = 'all' | 'p2p' | 'ai';

function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return 'agora';
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
    if (diffSeconds < 60) return 'agora';
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} min`;
    if (diffSeconds < 86400) {
      if (date.getDate() === now.getDate()) {
        return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date);
      }
      return 'Ontem';
    }
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date);
  } catch {
    return 'agora';
  }
}

function getInitials(name?: string | null): string {
  if (!name) return 'CL';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function priorityBadge(score = 0) {
  if (score >= 75) return { label: 'Alta intenção', className: 'border-emerald-300 bg-emerald-50 text-emerald-800 font-bold' };
  if (score >= 40) return { label: 'Média intenção', className: 'border-amber-300 bg-amber-50 text-amber-800' };
  return { label: 'Informativo', className: 'border-slate-300 bg-slate-50 text-slate-700' };
}

// =========================================================================
// SUBCOMPONENT: Thread Card in List (with real participant photo avatar)
// =========================================================================
function ThreadCard({
  item,
  active,
  onClick,
}: {
  item: UnifiedInboxItem;
  active: boolean;
  onClick: () => void;
}) {
  const isP2P = item.channel === 'p2p';
  const isAI = item.channel === 'ai';
  const initials = getInitials(item.participant?.name);
  const avatarUrl = item.participant?.avatar_url;
  const [imgError, setImgError] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full border-b border-slate-100 px-4 py-3.5 text-left transition-colors flex items-start gap-3 relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600',
        active ? 'bg-blue-50/70 border-l-4 border-l-blue-600' : 'hover:bg-slate-50/60'
      )}
      aria-current={active ? 'true' : undefined}
    >
      {/* Avatar (Photo with fallback to initials/bot) */}
      <div className="relative shrink-0 mt-0.5">
        {avatarUrl && !imgError ? (
          <img
            src={avatarUrl}
            alt={item.participant?.name || 'Avatar'}
            onError={() => setImgError(true)}
            className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200"
          />
        ) : (
          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white shadow-2xs',
              isP2P ? 'bg-indigo-600' : 'bg-cyan-700'
            )}
          >
            {isAI ? <Bot className="h-5 w-5" /> : initials}
          </div>
        )}

        {/* Small Channel or Online Indicator */}
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white text-[9px] font-bold text-white',
            isP2P ? 'bg-blue-600' : 'bg-teal-600'
          )}
          title={isP2P ? 'Canal Comprador (P2P)' : 'Canal Chat IA / Lead'}
        >
          {isP2P ? <User className="h-2 w-2" /> : <Bot className="h-2 w-2" />}
        </span>
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-bold text-slate-900 leading-tight">
            {item.participant?.name || (isP2P ? 'Comprador Solar' : 'Visitante IA')}
          </span>
          <span className="shrink-0 text-[10px] text-slate-400 font-medium">
            {formatRelativeTime(item.updated_at)}
          </span>
        </div>

        {/* Location / Subtitle / Proposal Tag */}
        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
          <span className="truncate text-[11px] text-slate-500 font-medium">
            {item.lead?.city ? `${item.lead.city} - ${item.lead.state || 'UF'}` : isP2P ? 'Comprador' : 'Chat IA'}
          </span>

          {item.marketplace_proposal_reference && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
              Proposta #{item.marketplace_proposal_reference}
            </span>
          )}
        </div>

        {/* Last message snippet + Unread count */}
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="line-clamp-1 text-xs text-slate-600 leading-normal">
            {item.last_message?.body ? (
              <span>
                {item.last_message.sender_type === 'Company' ? (
                  <span className="font-semibold text-slate-700">Você: </span>
                ) : null}
                {item.last_message.body}
              </span>
            ) : (
              <span className="italic text-slate-400">Conversa aberta</span>
            )}
          </p>

          {item.unread_count > 0 && (
            <span className="flex h-4 min-w-[18px] shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white shadow-xs">
              {item.unread_count}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// =========================================================================
// MAIN COMPONENT: LiveInbox
// =========================================================================
export default function LiveInbox() {
  const { activeCompany } = useCompanyContext();
  return <LiveInboxWorkspace key={activeCompany?.id ?? 'no-company'} />;
}
function LiveInboxWorkspace() {
  const { t } = useDashboardCopy();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { activeCompany, isLoading: companyLoading } = useCompanyContext();

  const companyId = activeCompany ? Number(activeCompany.id) : null;
  const companyIdStr = activeCompany?.id ? String(activeCompany.id) : '';

  const { stats: dashboardStats, featureAccess } = useCompanyDashboardData(companyIdStr);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const tabAccessEntries = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(DASHBOARD_TAB_FEATURE_KEYS).map(([tabId, featureKey]) => [
          tabId,
          getFeatureAccessEntry(featureAccess, featureKey),
        ])
      ),
    [featureAccess]
  );

  const visibleTabIds = useMemo(
    () =>
      getFlatNavigationByContext('operational')
        .map((item) => item.id)
        .filter(
          (tabId) => ALWAYS_VISIBLE_TABS.has(tabId) || !isFeatureHiddenEntry(tabAccessEntries[tabId])
        ),
    [tabAccessEntries]
  );

  const lockedTabIds = useMemo(
    () =>
      new Set(
        Object.entries(tabAccessEntries)
          .filter(([, entry]) => isFeatureLockedEntry(entry))
          .map(([tabId]) => tabId)
      ),
    [tabAccessEntries]
  );

  // Filter & Search states (Strictly real data)
  const [items, setItems] = useState<UnifiedInboxItem[]>([]);
  const [counts, setCounts] = useState<UnifiedInboxCounts>(EMPTY_COUNTS);
  const [channelsStatus, setChannelsStatus] = useState<{
    p2p: { enabled: boolean; reason?: string };
    ai: { enabled: boolean; reason?: string };
  }>({ p2p: { enabled: true }, ai: { enabled: true } });

  const [filter, setFilter] = useState<FilterType>('all');
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'recent' | 'unread'>('recent');

  // Selected thread (Composite ID: "p2p:<id>" or "ai:<id>")
  const initialSelectedId = useMemo(() => {
    const rawConv = searchParams.get('conversation_id');
    if (rawConv) return `p2p:${rawConv}`;
    const rawSession = searchParams.get('session_id');
    if (rawSession) return `ai:${rawSession}`;
    const rawId = searchParams.get('id');
    if (rawId) return rawId.includes(':') ? rawId : `p2p:${rawId}`;
    return null;
  }, [searchParams]);

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const nextCursor = useRef<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  // Messages in active thread
  const [threadMessages, setThreadMessages] = useState<NativeMessage[]>([]);
  const [messageCursor, setMessageCursor] = useState<string | null>(null);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [nearBottom, setNearBottom] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const shellRef = useInboxViewport();
  const [activities, setActivities] = useState<InboxActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [media, setMedia] = useState<{ url: string; filename: string; content_type: string } | null>(null);

  // Modals
  const [savedRepliesOpen, setSavedRepliesOpen] = useState(false);
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [buyerProfileOpen, setBuyerProfileOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const threadRequest = useRef(0);
  const selectionRef = useRef(selectedId);
  const draftsRef = useRef<Record<string, string>>({});
  const pendingFiles = useRef<Record<string, File | null>>({});
  const failedMessages = useRef<Record<string, NativeMessage[]>>({});
  const listRequest = useRef(0);
  const cursorInitialized = useRef(false);
  const shouldFollowRef = useRef(true);
  const sendingRef = useRef(false);
  const uploadLock = useRef(false);
  const fileKeys = useRef(new WeakMap<File, string>());
  const messageScrolls = useRef<Record<string, number>>({});
  const restoreScroll = useRef<number | null>(null);

  const selectThread = (id: string | null) => {
    if (sendingRef.current || uploadLock.current || id === selectedId) return;
    if (selectedId) { draftsRef.current[selectedId] = draft; pendingFiles.current[selectedId] = pendingFile; failedMessages.current[selectedId] = threadMessages.filter(m => m.status === 'failed'); if (timelineRef.current) messageScrolls.current[selectedId] = timelineRef.current.scrollTop; }
    restoreScroll.current = id ? messageScrolls.current[id] ?? null : null;
    cursorInitialized.current = false;
    setMessageCursor(null); setLoadingEarlier(false); setNearBottom(true); setMedia(null);
    selectionRef.current = id;
    threadRequest.current += 1;
    setThreadMessages(id ? failedMessages.current[id] || [] : []);
    setActivities([]);
    setMessagesError(null);
    setComposerError(null);
    setPendingFile(id ? pendingFiles.current[id] || null : null);
    setDraft(id ? draftsRef.current[id] || '' : '');
    setDetailsOpen(false);
    setBuyerProfileOpen(false);
    shouldFollowRef.current = true;
    setSelectedId(id);
  };
  useEffect(() => {
    if (composerRef.current) {
      composerRef.current.style.height = 'auto';
      composerRef.current.style.height = Math.min(composerRef.current.scrollHeight, 120) + 'px';
    }
  }, [draft, selectedId]);

  const sortedItems = useMemo(() => [...items].sort((a, b) => {
    if (sortOrder === 'unread' && Boolean(a.unread_count) !== Boolean(b.unread_count)) return Number(Boolean(b.unread_count)) - Number(Boolean(a.unread_count));
    return Date.parse(b.updated_at) - Date.parse(a.updated_at);
  }), [items, sortOrder]);

  // Current selected item
  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) || null,
    [items, selectedId]
  );

  // Sound preference on mount
  useEffect(() => {
    setSoundEnabled(getInboxSoundPreference());
  }, []);

  const toggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    setInboxSoundPreference(nextVal);
  };

  // Auth redirect protection
  useEffect(() => {
    if (authLoading || companyLoading) return;
    if (!user) router.replace('/login?return_to=%2Fdashboard%2Finbox');
    else if (user.role === 'review') router.replace('/review-dashboard');
    else if (!companyId && user.role !== 'admin') router.replace('/select-company');
  }, [authLoading, companyId, companyLoading, router, user]);

  // =========================================================================
  // Load unified items list from Real API
  // =========================================================================
  const loadItems = useCallback(
    async (isLoadMore = false) => {
      if (!companyId) return;
      const request = ++listRequest.current;

      if (isLoadMore) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const response = await unifiedInboxApi.list({
          companyId,
          channel,
          filter,
          q: query,
          cursor: isLoadMore ? nextCursor.current || undefined : undefined,
          limit: 30,
        });

        if (request !== listRequest.current) return;
        if (isLoadMore) {
          setItems((prev) => {
            const map = new Map<string, UnifiedInboxItem>();
            prev.forEach((it) => map.set(it.id, it));
            response.items.forEach((it) => map.set(it.id, it));
            return Array.from(map.values());
          });
        } else {
          setItems(response.items);
          setCounts(response.counts);
          setChannelsStatus(response.channels_status);

          // Auto-select first real item if desktop and none selected
          if (!selectedId && response.items.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 1280) {
            if (!selectionRef.current) { selectionRef.current = response.items[0].id; setSelectedId(response.items[0].id); }
          }
        }

        nextCursor.current = response.pagination?.next_cursor || null;
        setHasMore(response.pagination?.has_next_page || false);
      } catch (err: any) {
        if (request !== listRequest.current) return;
        console.error('[UnifiedInbox] Falha ao carregar lista real:', err);
        setError(
          err?.status === 403
            ? 'Você não possui permissão para acessar as mensagens desta empresa.'
            : 'Não foi possível carregar as conversas da empresa no momento.'
        );
      } finally {
        if (request === listRequest.current) { setLoading(false); setLoadingMore(false); }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [companyId, channel, filter, query]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadItems(false);
    }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [loadItems, query]);

  const reconnectRef = useRef<() => void>(() => undefined);
  const { isOffline, isFocused } = useRealtimeConnection(() => reconnectRef.current());

  // =========================================================================
  // Load real messages for selected thread
  // =========================================================================
  const loadThreadMessages = useCallback(async (quiet = false) => {
    if (!companyId || !selectedItem) {
      setThreadMessages([]);
      setActivities([]);
      setLoadingMessages(false);
      return;
    }

    const request = ++threadRequest.current;
    const isCurrent = () => request === threadRequest.current && selectionRef.current === selectedItem.id;
    if (!quiet) setLoadingMessages(true);
    setMessagesError(null);

    try {
      if (selectedItem.channel === 'p2p') {
        const rawP2PMessages = await conversationsApi.getMessages(selectedItem.raw_id);
        const mapped = (rawP2PMessages || []).map((m: DirectMessage) => ({
          id: m.id,
          client_message_id: m.client_message_id,
          body: m.body,
          sender_type: (m.sender_type === 'Company' ? 'Company' : 'User') as 'Company' | 'User',
          sender_name: m.sender_type === 'Company' ? 'Sua Empresa' : selectedItem.participant.name,
          created_at: m.created_at,
          attachments: (m.attachments || []).map((att: any, idx: number) => ({
            id: att.id || idx,
            filename: att.filename || 'Arquivo',
            url: att.url || '',
            content_type: att.content_type || 'application/octet-stream',
          })),
          status: (m.read_at ? 'read' : 'sent') as 'read' | 'sent',
        }));

        if (!isCurrent()) return;
        setThreadMessages(prev => mergeNativeMessages(prev, mapped));
        setActivities([]);

        // Mark read
        if (selectedItem.unread_count > 0) {
          await conversationsApi.markRead(selectedItem.raw_id);
          setItems((current) =>
            current.map((it) => (it.id === selectedItem.id ? { ...it, unread_count: 0 } : it))
          );
          setCounts((prev) => ({ ...prev, unread: Math.max(0, prev.unread - selectedItem.unread_count) }));
        }
      } else {
        // AI Session channel
        const response = await inboxApi.messages(companyId, selectedItem.raw_id);
        const mapped = (response.messages || []).map((m: InboxMessage) => ({
          id: m.id,
          client_message_id: m.client_message_id,
          body: m.content,
          sender_type: (m.role === 'agent'
            ? 'Company'
            : m.role === 'assistant'
            ? 'Bot'
            : m.role === 'system'
            ? 'System'
            : 'User') as 'Company' | 'User' | 'Bot' | 'System',
          sender_name: m.sender_name || (m.role === 'assistant' ? 'Assistente IA' : selectedItem.participant.name),
          created_at: m.created_at,
          attachments: m.attachments,
          status: 'sent' as const,
        }));

        if (!isCurrent()) return;
        if (!cursorInitialized.current) { cursorInitialized.current = true; setMessageCursor(response.next_cursor || null); }
        setThreadMessages(prev => mergeNativeMessages(prev, mapped));

        try {
          const actRes = await inboxApi.activities(companyId, selectedItem.raw_id);
          if (isCurrent()) setActivities(actRes.activities || []);
        } catch {
          // ignore activities failure
        }

        if (selectedItem.unread_count > 0) {
          if (!isCurrent()) return;
          await inboxApi.markRead(companyId, selectedItem.raw_id);
          setItems((current) =>
            current.map((it) => (it.id === selectedItem.id ? { ...it, unread_count: 0 } : it))
          );
          setCounts((prev) => ({ ...prev, unread: Math.max(0, prev.unread - selectedItem.unread_count) }));
        }
      }
    } catch (err) {
      console.error('[UnifiedInbox] Falha ao carregar mensagens reais:', err);
      if (isCurrent()) { if (quiet) setComposerError('Não foi possível atualizar a conversa.'); else setMessagesError('Não foi possível carregar as mensagens desta conversa.'); }
    } finally {
      if (isCurrent()) setLoadingMessages(false);
    }
  }, [companyId, selectedItem]);

  useEffect(() => {
    void loadThreadMessages();
    return () => { threadRequest.current += 1; };
  }, [companyId, selectedId, selectedItem?.raw_id]);

  const syncRef = useRef(loadThreadMessages);
  useEffect(() => { syncRef.current = loadThreadMessages; reconnectRef.current = () => { void loadItems(false); void loadThreadMessages(true); }; }, [loadItems, loadThreadMessages]);
  useEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline || loadingMessages) return;
    if (restoreScroll.current !== null && threadMessages.length) { timeline.scrollTop = restoreScroll.current; restoreScroll.current = null; return; }
    if (shouldFollowRef.current) timeline.scrollTop = timeline.scrollHeight;
  }, [threadMessages.length, loadingMessages]);
  useEffect(() => {
    setSocketConnected(false);
    if (!selectedItem || !companyId) return;
    const consumer = getConsumer();
    if (!consumer) return;
    const id = selectedItem.id;
    const subscription = consumer.subscriptions.create(selectedItem.channel === 'p2p'
      ? { channel: 'ConversationChannel', conversation_id: selectedItem.raw_id }
      : { channel: 'CompanyInboxChannel', company_id: companyId, session_id: selectedItem.raw_id }, {
      connected: () => { if (selectionRef.current === id) { setSocketConnected(true); void syncRef.current(true); } },
      disconnected: () => setSocketConnected(false),
      rejected: () => setSocketConnected(false),
      received: (event: any) => {
        if (selectionRef.current !== id) return;
        if (selectedItem.channel === 'p2p' && ['message.created','message.read'].includes(event.event)) {
          void syncRef.current(true);
        } else if (selectedItem.channel === 'ai' && event.type === 'inbox.message.created' && Number(event.session?.id) === selectedItem.raw_id) {
          void syncRef.current(true);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [companyId, selectedItem?.id]);
  useEffect(() => {
    if (!selectedItem || !isFocused || isOffline) return;
    const timer = window.setInterval(() => { if (!sendingRef.current && !uploading) void syncRef.current(true); }, socketConnected ? 60000 : 15000);
    return () => window.clearInterval(timer);
  }, [selectedItem?.id, isFocused, isOffline, socketConnected, uploading]);
  const loadEarlier = async () => {
    if (!selectedItem || selectedItem.channel !== 'ai' || !companyId || !messageCursor || loadingEarlier) return;
    const id = selectedItem.id;
    setLoadingEarlier(true);
    try {
      const response = await inboxApi.messages(companyId, selectedItem.raw_id, messageCursor);
      if (selectionRef.current !== id) return;
      const el = timelineRef.current;
      const height = el?.scrollHeight || 0; const top = el?.scrollTop || 0;
      shouldFollowRef.current = false;
      setThreadMessages(prev => mergeNativeMessages(prev, (response.messages || []).map((m): NativeMessage => ({ id: m.id, client_message_id: m.client_message_id, body: m.content, sender_type: m.role === 'agent' ? 'Company' : m.role === 'assistant' ? 'Bot' : m.role === 'system' ? 'System' : 'User', sender_name: m.sender_name, created_at: m.created_at, attachments: m.attachments, status: 'sent' }))));
      setMessageCursor(response.next_cursor || null);
      requestAnimationFrame(() => { if (selectionRef.current === id && timelineRef.current) timelineRef.current.scrollTop = top + timelineRef.current.scrollHeight - height; });
    } catch { if (selectionRef.current === id) setComposerError('Não foi possível carregar mensagens anteriores.'); }
    finally { if (selectionRef.current === id) setLoadingEarlier(false); }
  };

  // Retry reuses the same client_message_id; ACKs reconcile.
  const handleSendMessage = async (retry?: NativeMessage) => {
    const text = retry?.body || draft.trim();
    if (!text || !selectedItem || !companyId || sendingRef.current || uploadLock.current || isOffline) return;
    sendingRef.current = true; setSending(true); setComposerError(null); shouldFollowRef.current = true;
    const clientMsgId = retry?.client_message_id || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const optimistic: NativeMessage = { id: retry?.id || -Date.now(), client_message_id: clientMsgId, body: text, sender_type: 'Company', sender_name: 'Sua Empresa', created_at: retry?.created_at || new Date().toISOString(), status: 'sending' };
    setThreadMessages(prev => mergeNativeMessages(prev, [optimistic]));
    if (!retry) setDraft('');
    try {
      let sent: NativeMessage;
      if (selectedItem.channel === 'p2p') {
        const result = await conversationsApi.sendMessage(selectedItem.raw_id, text, { client_message_id: clientMsgId });
        sent = { ...optimistic, id: result.id, body: result.body, created_at: result.created_at, status: result.read_at ? 'read' : 'sent' };
      } else {
        const result = await inboxApi.send(companyId, selectedItem.raw_id, text, clientMsgId);
        sent = { ...optimistic, id: result.id, body: result.content, created_at: result.created_at, status: 'sent' };
      }
      setThreadMessages(prev => mergeNativeMessages(prev, [sent]));
      if (soundEnabled) playNotificationSound();
    } catch {
      setComposerError('Envio não confirmado. Use Tentar novamente na mensagem.');
      setThreadMessages(prev => prev.map(m => m.client_message_id === clientMsgId && m.status === 'sending' ? { ...m, status: 'failed' } : m));
    } finally { sendingRef.current = false; setSending(false); }
  };

  // Upload file
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file || !companyId || !selectedItem || uploadLock.current || sendingRef.current) return;
    const maxMb = selectedItem.channel === 'p2p' ? 10 : 15;
    if (file.size === 0 || file.size > maxMb * 1024 * 1024) { setComposerError('Selecione um arquivo válido de até ' + maxMb + ' MB.'); return; }
    if (selectedItem.channel === 'p2p' && !['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)) { setComposerError('Neste canal, envie PDF, JPEG, PNG ou WebP.'); return; }
    setComposerError(null);
    setPendingFile(file);
  };
  const sendPendingFile = async () => {
    const file = pendingFile;
    if (!file || !companyId || !selectedItem || uploadLock.current || sendingRef.current || isOffline) return;
    uploadLock.current = true; setUploading(true); setComposerError(null);
    const clientId = fileKeys.current.get(file) || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    fileKeys.current.set(file, clientId);
    try {
      if (selectedItem.channel === 'p2p') await conversationsApi.sendFile(selectedItem.raw_id, file, clientId);
      else await inboxApi.sendFile(companyId, selectedItem.raw_id, file, clientId);
      setPendingFile(null); shouldFollowRef.current = true;
      await loadThreadMessages(true);
    } catch { setComposerError('Envio do arquivo não confirmado. Verifique a conexão e tente novamente.'); }
    finally { uploadLock.current = false; setUploading(false); }
  };

  // Actions
  const handleTakeover = async () => {
    if (!companyId || !selectedItem || selectedItem.channel !== 'ai') return;
    try {
      await inboxApi.updateMode(companyId, selectedItem.raw_id, 'human_manual');
      setItems((prev) =>
        prev.map((it) =>
          it.id === selectedItem.id
            ? { ...it, capabilities: { ...it.capabilities, can_takeover: false, can_return_to_bot: true, can_reply: true } }
            : it
        )
      );
      void loadThreadMessages();
    } catch (err) {
      console.error('Falha ao assumir atendimento:', err);
    }
  };

  const handleReturnToBot = async () => {
    if (!companyId || !selectedItem || selectedItem.channel !== 'ai') return;
    try {
      await inboxApi.updateMode(companyId, selectedItem.raw_id, 'bot_only');
      setItems((prev) =>
        prev.map((it) =>
          it.id === selectedItem.id
            ? { ...it, capabilities: { ...it.capabilities, can_takeover: true, can_return_to_bot: false, can_reply: true } }
            : it
        )
      );
      void loadThreadMessages();
    } catch (err) {
      console.error('Falha ao devolver ao bot:', err);
    }
  };

  const handleResolveP2P = async () => {
    if (!selectedItem || selectedItem.channel !== 'p2p') return;
    try {
      await conversationsApi.resolve(selectedItem.raw_id);
      setItems((prev) =>
        prev.map((it) => (it.id === selectedItem.id ? { ...it, status: 'resolved' } : it))
      );
    } catch (err) {
      console.error('Falha ao resolver conversa:', err);
    }
  };

  const handleReopenP2P = async () => {
    if (!selectedItem || selectedItem.channel !== 'p2p') return;
    try {
      await conversationsApi.reopen(selectedItem.raw_id);
      setItems((prev) =>
        prev.map((it) => (it.id === selectedItem.id ? { ...it, status: 'open' } : it))
      );
    } catch (err) {
      console.error('Falha ao reabrir conversa:', err);
    }
  };

  const filterTabs: Array<{ value: FilterType; label: string; count: number; isRed?: boolean }> = [
    { value: 'all', label: 'Todas', count: counts.all },
    { value: 'unread', label: 'Não lidas', count: counts.unread, isRed: counts.unread > 0 },
    { value: 'waiting_reply', label: 'Aguardando resposta', count: counts.waiting_reply },
    { value: 'archived', label: 'Arquivadas', count: counts.archived },
  ];

  const participantAvatarUrl = selectedItem?.participant?.avatar_url;
  const leadPhone = selectedItem?.lead?.phone?.replace(/\D/g, '') || selectedItem?.participant?.phone?.replace(/\D/g, '') || '';
  const whatsappLink = leadPhone
    ? `https://wa.me/55${leadPhone}?text=${encodeURIComponent(
        `Olá ${selectedItem?.participant?.name || 'Cliente'}! Sou da equipe de atendimento da sua cotação solar no Avalia Solar.`
      )}`
    : null;

  if (authLoading || companyLoading || (!companyId && user?.role !== 'admin')) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" aria-label="Carregando caixa de entrada" />
      </div>
    );
  }

  return (
    <div ref={shellRef} className="dashboard-theme-shell h-[var(--inbox-viewport-height,100dvh)] min-h-0 overflow-hidden bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept={selectedItem?.channel === "p2p" ? "image/jpeg,image/png,image/webp,application/pdf" : "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"}
      />

      {/* Enterprise Sidebar */}
      <EnterpriseSidebar
        activeTab="live-inbox"
        onTabChange={(tab) => {
          if (tab === 'live-inbox') return;
          router.push(`/dashboard?tab=${tab}`);
        }}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pendingCount={dashboardStats?.pendingApprovals || 0}
        pendingReviewsCount={dashboardStats?.pendingReviewsCount || 0}
        visibleTabIds={visibleTabIds}
        lockedTabIds={lockedTabIds}
        onLockedTabClick={() => router.push('/dashboard?tab=product-pricing')}
      />

      {!selectedId && !sidebarOpen && !detailsOpen && !savedRepliesOpen && !newConversationOpen && !buyerProfileOpen && (
        <MobileBottomNavigation
          activeTab="live-inbox"
          onTabChange={(tab) => {
            if (tab !== 'live-inbox') router.push(`/dashboard?tab=${encodeURIComponent(tab)}&company_id=${encodeURIComponent(companyIdStr)}`);
          }}
          onOpenNavigation={() => setSidebarOpen(true)}
          pendingReviewsCount={dashboardStats?.pendingReviewsCount || 0}
          visibleTabIds={visibleTabIds}
          lockedTabIds={lockedTabIds}
          onLockedTabClick={() => router.push(`/dashboard?tab=product-pricing&company_id=${encodeURIComponent(companyIdStr)}`)}
        />
      )}

      {/* Main Canvas Area - Pinned to 100% viewport */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col h-full overflow-hidden md:pl-[var(--enterprise-sidebar-width,64px)]">
        {/* Canonical Dashboard Navbar (Maintained as requested) */}
        <div className={cn('shrink-0', selectedId && 'hidden xl:block')}>
        <DashboardToolbar
          company={activeCompany ? { name: activeCompany.name, plan_tier: activeCompany.plan_tier } : null}
          onTabChange={(tabId) => {
            if (tabId === 'live-inbox' || tabId === 'chat') return;
            router.push(`/dashboard?tab=${tabId}`);
          }}
          onToggleNavigation={() => setSidebarOpen((prev) => !prev)}
          navigationOpen={sidebarOpen}
          visibleTabIds={visibleTabIds}
          lockedTabIds={lockedTabIds}
          onLockedTabClick={() => router.push(`/dashboard?tab=product-pricing&company_id=${encodeURIComponent(companyIdStr)}`)}
          themeToggle={<ThemeToggle />}
        />

        </div>
        {/* Page Title & Subtitle Banner - Compact */}
        <div data-testid="inbox-list-heading" className={cn("px-3 md:px-6 pt-1 pb-1.5 flex min-w-0 items-center justify-between gap-2 shrink-0", selectedId && "hidden xl:flex")}>
          <div>
            <h1 className="text-[22px] font-semibold text-[hsl(var(--dashboard-ink))] tracking-tight leading-tight">
              {t('Mensagens')}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Conversas e oportunidades comerciais.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Realtime sound toggle */}
            <button
              type="button"
              onClick={toggleSound}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs"
              aria-label={soundEnabled ? 'Silenciar alertas de som' : 'Ativar alertas de som'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Silenciar alertas de som' : 'Ativar alertas de som'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-blue-600" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            </button>

            {/* Refresh list button */}
            <button
              type="button"
              onClick={() => void loadItems(false)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs"
              aria-label="Atualizar lista de conversas"
              title="Atualizar lista de conversas"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Action & Filter Bar (Sub-Header) - Compact */}
        <div data-testid="inbox-list-controls" className={cn("px-3 md:px-6 pb-2 flex min-w-0 flex-col lg:flex-row lg:items-center justify-between gap-2 shrink-0", selectedId && "hidden xl:flex")}>
          {/* Real Filter Pills */}
          <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 sm:pb-0">
            {filterTabs.map((tab) => {
              const isActive = filter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setFilter(tab.value)}
                  className={cn(
                    'flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors shrink-0',
                    isActive
                      ? 'border-2 border-blue-600 bg-blue-50/70 text-blue-600 shadow-2xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'text-xs font-bold',
                      tab.isRed ? 'text-red-500 font-black' : isActive ? 'text-blue-600' : 'text-slate-500'
                    )}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box & Actions */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-64">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar conversas"
                className="min-h-11 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-base sm:text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs transition-all outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Sort order toggle button */}
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'recent' ? 'unread' : 'recent'))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
              aria-label={sortOrder === "recent" ? "Ordenar por não lidas" : "Ordenar por recentes"} title="Alternar ordenação" aria-pressed={sortOrder === "unread"}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            {/* Nova conversa CTA */}
            <button
              type="button"
              onClick={() => setNewConversationOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] px-3.5 text-xs font-bold text-white shadow-sm transition-all shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Conversas disponíveis</span><span className="sr-only sm:hidden">Conversas disponíveis</span>
            </button>
          </div>
        </div>

        {/* Master 3-Column Card Container */}
        <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden", selectedId ? "xl:px-4 xl:pb-2.5" : "px-3 pb-2.5 md:px-6")}>
          <div className={cn("grid h-full min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden bg-white xl:grid-cols-[minmax(220px,270px)_minmax(0,1fr)_minmax(220px,270px)] 2xl:grid-cols-[310px_minmax(0,1fr)_325px]", selectedId ? "xl:rounded-xl xl:border xl:border-slate-200" : "rounded-xl border border-slate-200")}>
            {/* ========================================================= */}
            {/* COLUMN 1: Conversation List */}
            {/* ========================================================= */}
            <section
              className={cn(
                'min-h-0 flex flex-col border-r border-slate-200 bg-white',
                selectedId && 'hidden xl:flex'
              )}
              aria-label="Lista de conversas"
            >
              {/* Header */}
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900 tracking-tight">Conversas</h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {items.length}
                  </span>
                </div>

                {/* Channel segmented selector */}
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setChannel('all')}
                    className={cn(
                      'px-2 py-1 rounded-md transition-all',
                      channel === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                    )}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('p2p')}
                    className={cn(
                      'px-2 py-1 rounded-md transition-all',
                      channel === 'p2p' ? 'bg-white text-blue-700 shadow-2xs font-bold' : 'text-slate-500'
                    )}
                  >
                    Compradores
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('ai')}
                    className={cn(
                      'px-2 py-1 rounded-md transition-all',
                      channel === 'ai' ? 'bg-white text-cyan-800 shadow-2xs font-bold' : 'text-slate-500'
                    )}
                  >
                    Chat IA
                  </button>
                </div>
              </div>

              {/* Items List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-[calc(var(--mobile-nav-height)+var(--safe-area-inset-bottom))] md:pb-0">
                {loading ? (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-slate-400">
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600 mb-2" />
                    <p className="text-xs">Carregando conversas reais...</p>
                  </div>
                ) : error ? (
                  <div className="p-6 text-center text-xs text-red-700 space-y-2">
                    <p className="font-semibold">{error}</p>
                    <button
                      type="button"
                      onClick={() => void loadItems(false)}
                      className="rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      Tentar novamente
                    </button>
                  </div>
                ) : items.length > 0 ? (
                  <>
                    {sortedItems.map((item) => (
                      <ThreadCard
                        key={item.id}
                        item={item}
                        active={item.id === selectedId}
                        onClick={() => selectThread(item.id)}
                      />
                    ))}

                    {hasMore && (
                      <div className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => void loadItems(true)}
                          disabled={loadingMore}
                          className="rounded-full border border-slate-300 px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {loadingMore ? 'Carregando mais...' : 'Carregar anteriores'}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500 my-auto">
                    <MessageSquare className="h-10 w-10 text-slate-300 mb-2.5" />
                    <h4 className="text-sm font-bold text-slate-800">Nenhuma conversa encontrada</h4>
                    <p className="mt-1 text-xs text-slate-500 max-w-[220px]">
                      {query
                        ? 'Nenhum resultado com o termo pesquisado.'
                        : filter === 'unread'
                        ? 'Nenhuma mensagem não lida no momento.'
                        : filter === 'waiting_reply'
                        ? 'Nenhuma conversa aguardando resposta.'
                        : filter === 'archived'
                        ? 'Nenhuma conversa arquivada.'
                        : 'Suas novas conversas com compradores e leads aparecerão aqui.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadItems(false)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t('Atualizar')}</span>
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* ========================================================= */}
            {/* COLUMN 2: Active Thread View */}
            {/* ========================================================= */}
            <section
              className={cn(
                'min-h-0 min-w-0 flex flex-col bg-white',
                !selectedId && 'hidden xl:flex'
              )}
              aria-label="Conversa ativa"
            >
              {selectedItem ? (
                <>
                  {/* Top Thread Header */}
                  <div data-testid="inbox-thread-header" className="flex min-w-0 shrink-0 items-center justify-between gap-1.5 border-b border-slate-100 px-2 py-1 pt-[max(4px,env(safe-area-inset-top))] lg:px-4 lg:py-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {/* Back button on mobile */}
                      <button
                        type="button"
                        onClick={() => selectThread(null)}
                        disabled={sending || uploading}
                        className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 xl:hidden"
                        aria-label="Voltar para a lista"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>

                      {/* Participant Avatar (Photo with fallback) */}
                      <div className="relative shrink-0">
                        {participantAvatarUrl ? (
                          <img
                            src={participantAvatarUrl}
                            alt={selectedItem.participant?.name || 'Avatar'}
                            className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div
                            className={cn(
                              'flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white shadow-2xs',
                              selectedItem.channel === 'p2p' ? 'bg-indigo-600' : 'bg-cyan-700'
                            )}
                          >
                            {selectedItem.channel === 'ai' ? (
                              <Bot className="h-5 w-5 text-white" />
                            ) : (
                              getInitials(selectedItem.participant?.name)
                            )}
                          </div>
                        )}
                      </div>

                      <button type="button" onClick={() => setBuyerProfileOpen(true)} className="min-w-0 flex-1 text-left focus-visible:ring-2 focus-visible:ring-ring" aria-label="Ver perfil do contato">
                        <h2 className="truncate text-sm font-semibold text-slate-900">{selectedItem.participant?.name || 'Contato'}</h2>
                        <p className="truncate text-xs text-slate-600">{selectedItem.channel === 'p2p' ? 'Comprador' : 'Chat IA'}</p>
                      </button>
                    </div>

                    {/* Header Action Buttons */}
                    <div className="hidden shrink-0 items-center gap-2 2xl:flex">
                      {whatsappLink && (
                        <a
                          href={whatsappLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-700 hover:bg-emerald-50 transition-colors shadow-2xs"
                          title="Conversar via WhatsApp"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          window.open('https://meet.google.com/new', '_blank');
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:bg-slate-50 transition-colors shadow-2xs"
                        title="Iniciar videochamada"
                      >
                        <Video className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setBuyerProfileOpen(true)}
                        className="flex items-center gap-1.5 rounded-xl border border-blue-600 text-blue-600 hover:bg-blue-50 px-3 py-1.5 text-xs font-bold transition-colors shadow-2xs"
                      >
                        <span>Ver perfil</span>
                      </button>

                    </div>
                    <button type="button" onClick={() => setDetailsOpen(true)} aria-label="Detalhes e ações da conversa" className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg text-slate-700 focus-visible:ring-2 focus-visible:ring-ring 2xl:hidden"><MoreHorizontal className="h-5 w-5" aria-hidden="true" /></button>
                  </div>

                  {/* Proposal Banner inside thread (if proposal reference exists) */}
                  {selectedItem.marketplace_proposal_reference && (
                    <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-3 py-1 text-xs text-amber-900">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                        <span className="min-w-0 break-words"><strong>Proposta #{selectedItem.marketplace_proposal_reference}</strong></span>
                      </div>
                      {selectedItem.marketplace_proposal_id && (
                        <a
                          href={`/dashboard/proposals?id=${selectedItem.marketplace_proposal_id}&company_id=${encodeURIComponent(companyIdStr)}`}
                          className="inline-flex min-h-12 shrink-0 items-center gap-1 text-xs font-medium text-amber-800 hover:underline"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Messages Timeline */}
                  <div ref={timelineRef} data-testid="inbox-timeline" onScroll={e => { const el = e.currentTarget; shouldFollowRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; setNearBottom(shouldFollowRef.current); }} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 space-y-2 bg-slate-50/20">
                    {messageCursor && <button type="button" onClick={() => void loadEarlier()} disabled={loadingEarlier} className="mx-auto block min-h-12 rounded-lg px-3 text-xs text-blue-700">{loadingEarlier ? "Carregando…" : "Mensagens anteriores"}</button>}
                    {loadingMessages ? (
                      <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                        <Loader2 className="h-6 w-6 animate-spin text-blue-600 mb-2" />
                        <p className="text-xs">Carregando histórico...</p>
                      </div>
                    ) : messagesError ? (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 text-center space-y-2">
                        <p className="font-semibold">{messagesError}</p>
                        <button
                          type="button"
                          onClick={() => void loadThreadMessages()}
                          className="underline font-bold text-red-900"
                        >
                          Tentar novamente
                        </button>
                      </div>
                    ) : threadMessages.length > 0 ? (
                      threadMessages.map((msg, idx) => {
                        const isOwn = msg.sender_type === 'Company';
                        const isBot = msg.sender_type === 'Bot';
                        const isSystem = msg.sender_type === 'System';

                        if (isSystem) {
                          return (
                            <div key={msg.id || idx} className="flex justify-center my-2">
                              <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-semibold text-slate-600">
                                {msg.body}
                              </span>
                            </div>
                          );
                        }

                        const day = new Date(msg.created_at).toLocaleDateString("pt-BR");
                        const previousDay = idx > 0 ? new Date(threadMessages[idx - 1].created_at).toLocaleDateString("pt-BR") : null;
                        return (
                          <React.Fragment key={msg.client_message_id || msg.id || idx}>
                          {day !== previousDay && <p className="py-1 text-center text-xs text-slate-600">{day}</p>}
                          <div
                            className={cn('flex items-end gap-2.5', isOwn ? 'justify-end' : 'justify-start')}
                          >
                            {/* Interlocutor avatar photo */}
                            {!isOwn && (
                              <div className="relative shrink-0 mb-0.5">
                                {participantAvatarUrl ? (
                                  <img
                                    src={participantAvatarUrl}
                                    alt={msg.sender_name || 'Comprador'}
                                    className="h-8 w-8 rounded-full object-cover"
                                  />
                                ) : (
                                  <div
                                    className={cn(
                                      'flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-2xs',
                                      isBot ? 'bg-cyan-700' : 'bg-indigo-600'
                                    )}
                                  >
                                    {isBot ? <Bot className="h-4 w-4" /> : getInitials(msg.sender_name || selectedItem.participant.name)}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Message Bubble */}
                            <div
                              className={cn(
                                'min-w-0 max-w-[82%] rounded-xl px-3 py-2 text-sm leading-relaxed',
                                isOwn
                                  ? 'bg-[#EAF2FF] border border-blue-100 text-slate-900 rounded-tr-none'
                                  : isBot
                                  ? 'bg-cyan-950 text-cyan-50 rounded-tl-none'
                                  : 'bg-slate-100 text-slate-800 rounded-tl-none'
                              )}
                            >
                              {/* Attachments if any */}
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div className="mb-2 space-y-1">
                                  {msg.attachments.map(att => {
                                    const canPreview = ['image/jpeg','image/png','image/webp','image/gif','application/pdf'].includes(att.content_type);
                                    const safeUrl = safeAttachmentUrl(att.url);
                                    if (!safeUrl) return <p key={att.id} className="break-words text-xs">Anexo indisponível: {att.filename}</p>;
                                    return canPreview ? (
                                      <button key={att.id} type="button" onClick={() => setMedia({ ...att, url: safeUrl })} aria-label={'Visualizar ' + att.filename} className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 text-left text-xs font-medium text-slate-800">
                                        <FileText className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1 break-all">{att.filename}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                                      </button>
                                    ) : (
                                      <a key={att.id} href={safeUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 min-w-0 items-center gap-2 rounded-lg bg-white p-2 text-xs font-medium text-blue-700"><FileText className="h-4 w-4 shrink-0" /><span className="min-w-0 break-all">{att.filename}</span><ExternalLink className="h-4 w-4 shrink-0" /></a>
                                    );
                                  })}
                                </div>
                              )}

                              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{msg.body}</p>

                              <div
                                className={cn(
                                  'mt-1.5 flex items-center justify-end gap-1 text-[10px]',
                                  isOwn ? 'text-slate-400' : 'text-slate-400'
                                )}
                              >
                                <span>
                                  {new Intl.DateTimeFormat('pt-BR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }).format(new Date(msg.created_at))}
                                </span>
                                {isOwn && (
                                  <span className="ml-0.5">
                                    {msg.status === 'failed' ? <button type="button" disabled={isOffline || sending || uploading} onClick={() => void handleSendMessage(msg)} className="min-h-12 px-1 text-rose-700 underline">Tentar novamente</button> : msg.status === 'sending' ? <span>Enviando…</span> : msg.status === 'read' ? (
                                      <CheckCheck className="h-3.5 w-3.5 text-blue-600 inline" />
                                    ) : (
                                      <Check className="h-3.5 w-3.5 text-slate-400 inline" />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center p-12 text-slate-400 text-center my-auto">
                        <MessageCircle className="h-10 w-10 text-slate-300 mb-2" />
                        <p className="text-xs text-slate-500">Nenhuma mensagem nesta conversa ainda.</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Envie uma resposta abaixo para iniciar o diálogo comercial.
                        </p>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {!nearBottom && <button type="button" className="mx-auto min-h-12 rounded-lg px-3 text-xs text-blue-700" onClick={() => { shouldFollowRef.current = true; if (timelineRef.current) timelineRef.current.scrollTop = timelineRef.current.scrollHeight; setNearBottom(true); }}>Ir para o final ↓</button>}
                  {isOffline && <p role="status" className="shrink-0 bg-amber-50 px-3 py-1 text-xs text-amber-900">Sem conexão. Seu rascunho está nesta tela.</p>}
                  <div data-testid="inbox-composer" className="shrink-0 border-t border-slate-100 bg-white px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
                    {composerError && <p role="alert" className="mb-1 break-words text-xs text-rose-700">{composerError}</p>}
                    {pendingFile && <div className="mb-2 flex min-w-0 items-center gap-1 rounded-lg border border-slate-200 p-1">
                      <span className="min-w-0 flex-1 break-all text-xs">{pendingFile.name}</span>
                      <button type="button" disabled={uploading} onClick={() => setPendingFile(null)} className="min-h-12 min-w-12 rounded-lg text-slate-600" aria-label="Remover anexo selecionado"><X className="mx-auto h-4 w-4" /></button>
                      <button type="button" disabled={isOffline || uploading || sending} onClick={() => void sendPendingFile()} className="min-h-12 rounded-lg bg-blue-700 px-2 text-xs font-medium text-white">{uploading ? 'Enviando…' : 'Enviar arquivo'}</button>
                    </div>}
                    <div className="flex min-w-0 items-end gap-1 rounded-xl border border-slate-200 px-1 py-1 focus-within:ring-2 focus-within:ring-blue-600">
                      <button type="button" disabled={uploading || sending} onClick={() => fileInputRef.current?.click()} aria-label="Anexar arquivo" className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg text-slate-600"><Paperclip className="h-5 w-5" /></button>
                      <textarea ref={composerRef} rows={1} value={draft} onChange={e => setDraft(e.target.value)} aria-label="Mensagem" placeholder="Mensagem…" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches) { e.preventDefault(); void handleSendMessage(); } }} className="min-h-12 min-w-0 flex-1 resize-none bg-transparent py-3 text-base leading-5 text-slate-900 outline-none" />
                      <button type="button" disabled={isOffline || sending || uploading || !draft.trim()} onClick={() => void handleSendMessage()} aria-label="Enviar mensagem" className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white disabled:opacity-50">{sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => setSavedRepliesOpen(true)} className="flex min-h-12 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-700"><FileText className="h-4 w-4" /> Respostas prontas</button>
                      <button type="button" onClick={() => setDraft(prev => prev + ' 😊')} aria-label="Inserir emoji" className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-slate-600"><Smile className="h-4 w-4" /></button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="m-auto max-w-sm p-8 text-center text-slate-500">
                  <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-blue-600" />
                  {selectedId && <button type="button" onClick={() => selectThread(null)} className="min-h-12 rounded-lg px-3 text-sm text-blue-700">Voltar para a lista</button>}
                  <h3 className="font-bold text-slate-900 text-base">{selectedId ? 'Conversa não disponível na lista atual' : 'Selecione uma conversa'}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Escolha uma conversa na lista à esquerda para responder a compradores ou gerenciar oportunidades.
                  </p>
                </div>
              )}
            </section>

            {/* ========================================================= */}
            {/* COLUMN 3: Right Contextual Panel */}
            {/* ========================================================= */}
            <aside
              className="hidden min-h-0 h-full border-l border-slate-200 bg-white xl:flex xl:flex-col overflow-hidden"
              aria-label="Detalhes da oportunidade"
            >
              {selectedItem ? (
                <>
                  {/* Pinned Header */}
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                    <h3 className="text-sm font-bold text-slate-900">Detalhes da oportunidade</h3>
                    <button
                      type="button"
                      onClick={() => setDetailsCollapsed(!detailsCollapsed)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      {detailsCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                    </button>
                  </div>

                  {!detailsCollapsed && (
                    <>
                      {/* Scrollable details body */}
                      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                        {/* Status */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-600">{t('Status')}</span>
                          <span className="rounded-xl bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 shadow-2xs">
                            {selectedItem.status === 'resolved' ? 'Resolvido' : 'Aguardando proposta'}
                          </span>
                        </div>

                        {/* Informações do cliente */}
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                              <User className="h-3.5 w-3.5" />
                            </div>
                            <h4 className="text-xs font-bold text-slate-900">Informações do cliente</h4>
                          </div>

                          <div className="space-y-2 text-xs pl-8">
                            <div className="flex items-center gap-2.5 text-slate-700 font-semibold">
                              <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{selectedItem.participant?.name || 'Cliente'}</span>
                            </div>
                            {selectedItem.participant?.email && (
                              <div className="flex items-center gap-2.5 text-slate-600">
                                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">{selectedItem.participant.email}</span>
                              </div>
                            )}
                            {(selectedItem.participant?.phone || selectedItem.lead?.phone) && (
                              <div className="flex items-center gap-2.5 text-slate-600">
                                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span>{selectedItem.participant?.phone || selectedItem.lead?.phone}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-2.5 text-slate-600">
                              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">
                                {[selectedItem.lead?.city, selectedItem.lead?.state].filter(Boolean).join(' - ') || 'Brasil'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Projeto / Lead */}
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                              <Building2 className="h-3.5 w-3.5" />
                            </div>
                            <h4 className="text-xs font-bold text-slate-900">Projeto</h4>
                          </div>

                          <div className="grid grid-cols-2 gap-y-2.5 text-xs pl-8">
                            <div>
                              <span className="text-[10px] text-slate-400 block font-medium">Tipo</span>
                              <span className="font-semibold text-slate-800">
                                {selectedItem.lead?.solution_type || selectedItem.lead?.project_type || 'Residencial'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-medium">Consumo estimado</span>
                              <span className="font-semibold text-slate-800">
                                {selectedItem.lead?.monthly_bill ? `R$ ${Number(selectedItem.lead.monthly_bill).toLocaleString('pt-BR')}` : 'A calcular'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-medium">Interesse</span>
                              <span className="font-semibold text-slate-800">
                                {selectedItem.marketplace_proposal_reference ? `Proposta #${selectedItem.marketplace_proposal_reference}` : 'Sistema completo'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-medium">Prazo</span>
                              <span className="font-semibold text-slate-800">
                                {selectedItem.lead?.temperature === 'hot' ? 'Imediato' : 'Até 3 meses'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Propostas Vinculadas */}
                        {selectedItem.linked_proposals && selectedItem.linked_proposals.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            <span className="text-xs font-bold text-slate-900">Propostas Vinculadas</span>
                            {selectedItem.linked_proposals.map((prop) => (
                              <div key={prop.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1 text-xs">
                                <div className="flex justify-between font-semibold">
                                  <span>Proposta #{prop.reference || prop.id}</span>
                                  <span className="uppercase text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-bold">
                                    {prop.status || 'Ativa'}
                                  </span>
                                </div>
                                {prop.value && (
                                  <p className="text-slate-600">
                                    Valor: <strong>{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(prop.value)}</strong>
                                  </p>
                                )}
                                <a
                                  href={`/dashboard/proposals?id=${prop.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 pt-1"
                                >
                                  <span>Abrir no dashboard</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* AI Session Takeover Controls */}
                        {selectedItem.channel === 'ai' && (
                          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                              <Bot className="h-4 w-4 text-blue-700" />
                              <span>Controle do Assistente IA</span>
                            </div>
                            <div className="flex gap-2">
                              {selectedItem.capabilities?.can_takeover && (
                                <button
                                  type="button"
                                  onClick={handleTakeover}
                                  className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
                                >
                                  Assumir
                                </button>
                              )}
                              {selectedItem.capabilities?.can_return_to_bot && (
                                <button
                                  type="button"
                                  onClick={handleReturnToBot}
                                  className="flex-1 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-50 transition-colors"
                                >
                                  Devolver ao Bot
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Pinned Bottom Actions */}
                      <div className="shrink-0 p-3 bg-white border-t border-slate-100 space-y-2">
                        {/* P2P Quick Actions */}
                        {selectedItem.channel === 'p2p' && (
                          <div>
                            {selectedItem.status === 'resolved' ? (
                              <button
                                type="button"
                                onClick={handleReopenP2P}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                              >
                                Reabrir conversa
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleResolveP2P}
                                className="w-full rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Concluir negociação</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Bottom CTA Button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedItem?.marketplace_proposal_id) {
                              window.open(`/dashboard/proposals?id=${selectedItem.marketplace_proposal_id}`, '_blank');
                            } else {
                              router.push('/dashboard/proposals');
                            }
                          }}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-sm transition-all"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Criar proposta</span>
                        </button>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="h-full bg-slate-50/50 p-6 flex flex-col justify-center text-center text-slate-400">
                  <Building2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                  <h4 className="text-sm font-bold text-slate-700">Painel de Contexto</h4>
                  <p className="mt-1 text-xs text-slate-500 max-w-[220px] mx-auto">
                    Os detalhes comerciais do comprador, propostas vinculadas e dados do lead aparecerão aqui.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>

        <Dialog open={!!media} onOpenChange={open => { if (!open) setMedia(null); }}>
          <DialogContent hideCloseButton className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none bg-background p-0 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] sm:h-[94dvh] sm:max-w-5xl sm:rounded-xl">
            <DialogHeader className="flex shrink-0 flex-row items-center gap-2 border-b p-2 text-left">
              <button type="button" onClick={() => setMedia(null)} aria-label="Voltar à conversa" className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-foreground"><ArrowLeft className="h-5 w-5" /></button>
              <DialogTitle className="min-w-0 flex-1 truncate text-sm">{media?.filename || 'Anexo'}</DialogTitle>
              {media && <a href={media.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir arquivo no navegador" className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-primary"><ExternalLink className="h-5 w-5" /></a>}
            </DialogHeader>
            {media && (media.content_type === 'application/pdf' ? <><p className="p-2 text-xs text-muted-foreground">Caso o leitor não exiba todas as páginas, use Abrir arquivo no navegador.</p><iframe title={media.filename} src={media.url} referrerPolicy="no-referrer" className="min-h-0 w-full flex-1 border-0 bg-white" /></> : <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/30 p-2"><img src={media.url} alt={media.filename} className="max-h-full max-w-full object-contain" /></div>)}
          </DialogContent>
        </Dialog>

        {/* Modal: Saved Replies Templates */}
        <SavedRepliesModal
          open={savedRepliesOpen}
          onOpenChange={setSavedRepliesOpen}
          onSelectReply={(content) => {
            setDraft((prev) => (prev ? `${prev}\n\n${content}` : content));
          }}
        />

        {/* Modal: Nova Conversa */}
        <Dialog open={newConversationOpen} onOpenChange={setNewConversationOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Conversas disponíveis
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <p className="text-xs text-slate-500">
                Selecione uma conversa existente para continuar o atendimento.
              </p>
              {items.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {items.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        selectThread(it.id);
                        setNewConversationOpen(false);
                      }}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:bg-blue-50/50 hover:border-blue-300 transition-all flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{it.participant.name}</h4>
                        <p className="text-[11px] text-slate-500">
                          {it.marketplace_proposal_reference ? `Proposta #${it.marketplace_proposal_reference}` : it.participant.email}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Nenhum comprador disponível para iniciar chat no momento.</p>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Modal: Ver Perfil do Comprador */}
        <Dialog open={buyerProfileOpen} onOpenChange={setBuyerProfileOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Perfil do Comprador
              </DialogTitle>
            </DialogHeader>
            {selectedItem && (
              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  {participantAvatarUrl ? (
                    <img
                      src={participantAvatarUrl}
                      alt={selectedItem.participant?.name || 'Avatar'}
                      className="h-12 w-12 rounded-full object-cover ring-1 ring-slate-200"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                      {getInitials(selectedItem.participant?.name)}
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{selectedItem.participant?.name}</h3>
                    <p className="text-xs text-slate-500">{selectedItem.participant?.email || 'Canal comercial'}</p>

                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">E-mail:</span>
                    <span className="font-semibold text-slate-900">{selectedItem.participant?.email || 'Não informado'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Telefone / WhatsApp:</span>
                    <span className="font-semibold text-slate-900">{selectedItem.participant?.phone || selectedItem.lead?.phone || 'Não informado'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Localidade:</span>
                    <span className="font-semibold text-slate-900">
                      {[selectedItem.lead?.city, selectedItem.lead?.state].filter(Boolean).join(' - ') || 'Brasil'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex gap-2">
                  {whatsappLink && (
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 text-xs transition-colors"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setBuyerProfileOpen(false);
                      router.push('/dashboard/proposals');
                    }}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 text-xs transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Criar Proposta</span>
                  </button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={detailsOpen && !!selectedItem} onOpenChange={setDetailsOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>Detalhes e ações da conversa</DialogTitle></DialogHeader>
            {selectedItem && <div className="space-y-2">
              <p className="break-words text-sm font-semibold">{selectedItem.participant?.name}</p>
              <p className="break-all text-xs text-slate-600">{selectedItem.participant?.email || 'E-mail não informado'}</p>
              <p className="text-xs text-slate-600">{selectedItem.participant?.phone || selectedItem.lead?.phone || 'Telefone não informado'}</p>
              <button type="button" onClick={() => { setDetailsOpen(false); setBuyerProfileOpen(true); }} className="min-h-12 w-full rounded-lg border px-3 text-left text-sm">Ver perfil</button>
              {whatsappLink && <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-lg border px-3 text-sm">WhatsApp</a>}
              <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-lg border px-3 text-sm">Abrir Google Meet</a>
              <button type="button" onClick={() => { setDetailsOpen(false); router.push(selectedItem.marketplace_proposal_id ? '/dashboard/proposals?id=' + selectedItem.marketplace_proposal_id : '/dashboard/proposals'); }} className="min-h-12 w-full rounded-lg bg-blue-700 px-3 text-sm text-white">{selectedItem.marketplace_proposal_id ? 'Ver proposta' : 'Propostas'}</button>
              {selectedItem.channel === 'ai' && selectedItem.capabilities?.can_takeover && <button type="button" onClick={() => void handleTakeover()} className="min-h-12 w-full rounded-lg border px-3 text-sm">Assumir atendimento</button>}
              {selectedItem.channel === 'ai' && selectedItem.capabilities?.can_return_to_bot && <button type="button" onClick={() => void handleReturnToBot()} className="min-h-12 w-full rounded-lg border px-3 text-sm">Devolver ao assistente</button>}
              {selectedItem.channel === 'p2p' && <button type="button" onClick={() => void (selectedItem.status === 'resolved' ? handleReopenP2P() : handleResolveP2P())} className="min-h-12 w-full rounded-lg border px-3 text-sm">{selectedItem.status === 'resolved' ? 'Reabrir conversa' : 'Resolver conversa'}</button>}
            </div>}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
