'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Download,
  FileText,
  Info,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Send,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { createConsumer } from '@rails/actioncable';
import {
  conversationsApi,
  type Conversation,
  type DirectMessage,
  type DirectMessageAttachment,
  type MarketplaceProposal,
} from '@/lib/api';
import { isRealtimeEnabled, resolveCableUrl } from '@/lib/cable';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import {
  applyReadReceipt,
  isNearBottom,
  mergeServerHistory,
  upsertMessage,
} from '@/lib/chat/reconcile-messages';
import {
  formatDate,
  getProposalDisplayPrice,
  getProposalLocation,
  getProposalRawTerm,
  getProposalSolutionLabel,
  hasPublishedVersion,
} from '@/lib/marketplace-proposals';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CompanyMark } from './ProposalSummary';

interface ProposalConversationProps {
  proposal: MarketplaceProposal;
  onBack: () => void;
  onViewProposal: () => void;
  onMeeting?: () => void;
  onNegotiate?: () => void;
}

export interface ChatMessage {
  id: string | number;
  client_message_id?: string | null;
  sender: 'company' | 'user';
  text: string;
  time: string;
  /** ISO de criação, usado para separadores por dia. */
  created_at?: string;
  attachment?: {
    name: string;
    size: string;
    url?: string;
  };
  attachments?: DirectMessageAttachment[];
  /** Anexos ainda não confirmados pelo servidor (o reenvio usa o mesmo payload). */
  pendingAttachments?: PendingAttachment[];
  read?: boolean;
  read_at?: string | null;
  sendStatus?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
}

interface PendingAttachment {
  data: string;
  filename: string;
  content_type: string;
  byte_size: number;
}

/** Espelha DirectMessage::ALLOWED_ATTACHMENT_TYPES e MAX_ATTACHMENT_SIZE do backend. */
const ACCEPTED_ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;
const COMPOSER_MAX_HEIGHT = 160;

const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' });

function formatBytes(bytes?: number | null) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

function dayLabel(iso?: string) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Hoje';
  if (date.toDateString() === yesterday.toDateString()) return 'Ontem';
  return dayFormatter.format(date);
}

function mapDirectMessageToChatMessage(m: DirectMessage): ChatMessage {
  const isCompany = m.sender_type === 'Company';
  const firstAtt = m.attachments?.[0];
  return {
    id: m.id,
    client_message_id: m.client_message_id,
    sender: isCompany ? 'company' : 'user',
    text: m.body,
    created_at: m.created_at,
    time: timeFormatter.format(new Date(m.created_at)),
    attachment: firstAtt
      ? {
          name: firstAtt.filename,
          size: formatBytes(firstAtt.byte_size),
          url: firstAtt.url || undefined,
        }
      : undefined,
    attachments: m.attachments,
    read: !!m.read_at,
    read_at: m.read_at,
    sendStatus: m.read_at ? 'read' : 'sent',
  };
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const newClientMessageId = () => `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/**
 * Chat da proposta (Spec 034, W3): workspace imersivo.
 * - Mobile: tela cheia (cobre navbar e bottom nav), header contextual, timeline como único
 *   scroll e composer ancorado acima do teclado via VisualViewport.
 * - Desktop: timeline + painel de contexto lateral, ocupando a altura útil da janela.
 */
export function ProposalConversation({
  proposal,
  onBack,
  onViewProposal,
  onMeeting,
  onNegotiate,
}: ProposalConversationProps) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  // O histórico começa vazio e é preenchido exclusivamente pela conversa persistida.
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const timelineRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const forceScroll = useRef(false);
  const lastCount = useRef(0);
  const { viewportHeight, viewportOffsetTop } = useVirtualKeyboard();

  const power = getProposalRawTerm(proposal, [
    'system_power',
    'power_kwp',
    'installed_power',
    'potencia',
  ]);
  const generation = getProposalRawTerm(proposal, ['monthly_generation', 'generation_kwh', 'geracao']);
  const price = getProposalDisplayPrice(proposal);
  const deadline = getProposalRawTerm(proposal, [
    'installation_deadline',
    'prazo',
    'installation_time',
  ]);
  const isPublished = hasPublishedVersion(proposal);
  const companyPhone = (proposal.company as { phone?: string | null }).phone;

  // Registro de superfície de comunicação para bloquear chat flutuante concorrente
  useEffect(() => {
    CommunicationSurfaceManager.open('embedded_chat');
    return () => {
      CommunicationSurfaceManager.close('embedded_chat');
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(max-width: 1023px)');
    const apply = () => setIsMobile(query.matches);
    apply();
    query.addEventListener?.('change', apply);
    return () => query.removeEventListener?.('change', apply);
  }, []);

  // Modo imersivo no mobile: trava o scroll do documento só enquanto o chat está aberto.
  useEffect(() => {
    if (!isMobile) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [isMobile]);

  // Carregar ou inicializar conversa real da API com resiliência
  const loadConversation = useCallback(async () => {
    setLoadingConversation(true);
    setLoadError(null);
    try {
      const conv = await conversationsApi.create(proposal.company.id, proposal.id);

      if (!conv?.id) return;
      setConversation(conv);

      const realMessages = await conversationsApi.getMessages(conv.id);
      setMessages((current) =>
        mergeServerHistory(current, (realMessages || []).map(mapDirectMessageToChatMessage))
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível carregar a conversa com esta empresa.';
      setLoadError(msg);
    } finally {
      setLoadingConversation(false);
    }
  }, [proposal.company.id, proposal.id]);

  useEffect(() => {
    void loadConversation();
  }, [loadConversation]);

  // Subscrição ActionCable em tempo real quando ativado
  useEffect(() => {
    if (!conversation?.id || !isRealtimeEnabled()) return;

    let consumer: ReturnType<typeof createConsumer> | null = null;
    let channel: { unsubscribe: () => void } | null = null;

    try {
      const cableUrl = resolveCableUrl();
      consumer = createConsumer(cableUrl);
      channel = consumer.subscriptions.create(
        { channel: 'ConversationChannel', conversation_id: conversation.id },
        {
          received: (data: {
            event?: string;
            body?: string;
            message?: DirectMessage;
            message_ids?: number[];
            read_at?: string;
          }) => {
            if (data?.event === 'message.created' || data?.body) {
              const rawMsg = (data.message || data) as DirectMessage;
              if (!rawMsg?.id) return;
              setMessages((prev) => upsertMessage(prev, mapDirectMessageToChatMessage(rawMsg)));
            } else if (data?.event === 'message.read') {
              // Só confirma leitura dos IDs enviados pelo servidor (sem presumir leitura de tudo).
              setMessages((prev) => applyReadReceipt(prev, data.message_ids, data.read_at));
            }
          },
        }
      );
    } catch {
      // Ignora falha de conexão inicial no ActionCable
    }

    return () => {
      try {
        channel?.unsubscribe();
        consumer?.disconnect();
      } catch {
        // cleanup silencioso
      }
    };
  }, [conversation?.id]);

  // Revalidação em retorno de foco: merge, nunca substitui pendentes (G-CHAT-04).
  useEffect(() => {
    if (!conversation?.id) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        conversationsApi
          .getMessages(conversation.id)
          .then((fresh) => {
            if (!fresh) return;
            setMessages((current) =>
              mergeServerHistory(current, fresh.map(mapDirectMessageToChatMessage))
            );
          })
          .catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [conversation?.id]);

  // Scroll: só acompanha o fim se o usuário já estava lá ou acabou de enviar (G-CHAT-05).
  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    const added = messages.length - lastCount.current;
    lastCount.current = messages.length;
    if (!timeline) return;
    if (forceScroll.current || stickToBottom.current) {
      forceScroll.current = false;
      timeline.scrollTop = timeline.scrollHeight;
      setUnseenCount(0);
    } else if (added > 0) {
      setUnseenCount((count) => count + added);
    }
  }, [messages]);

  const handleTimelineScroll = () => {
    const timeline = timelineRef.current;
    if (!timeline) return;
    stickToBottom.current = isNearBottom(timeline);
    if (stickToBottom.current) setUnseenCount(0);
  };

  const scrollToLatest = () => {
    const timeline = timelineRef.current;
    if (!timeline) return;
    stickToBottom.current = true;
    if (timeline.scrollTo) timeline.scrollTo({ top: timeline.scrollHeight, behavior: 'smooth' });
    else timeline.scrollTop = timeline.scrollHeight;
    setUnseenCount(0);
  };

  // Textarea autoexpansível (44–160 px).
  useLayoutEffect(() => {
    const textarea = composerRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    if (textarea.scrollHeight) {
      textarea.style.height = `${Math.min(textarea.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
    }
  }, [inputMessage]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files?.length) return;
    setAttachmentError(null);
    const selected = Array.from(files);
    const room = MAX_ATTACHMENTS - attachments.length;
    if (selected.length > room) {
      setAttachmentError(`Você pode anexar até ${MAX_ATTACHMENTS} arquivos por mensagem.`);
    }
    const accepted: PendingAttachment[] = [];
    for (const file of selected.slice(0, Math.max(room, 0))) {
      if (!ACCEPTED_ATTACHMENT_TYPES.includes(file.type)) {
        setAttachmentError('Formato não suportado. Envie PDF, JPG, PNG ou WebP.');
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setAttachmentError(`"${file.name}" ultrapassa 10 MB.`);
        continue;
      }
      try {
        accepted.push({
          data: await readAsDataUrl(file),
          filename: file.name,
          content_type: file.type,
          byte_size: file.size,
        });
      } catch {
        setAttachmentError(`Não foi possível ler "${file.name}".`);
      }
    }
    if (accepted.length) setAttachments((current) => [...current, ...accepted]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const deliver = async (clientMessageId: string, text: string, files: PendingAttachment[]) => {
    if (!conversation?.id) return;
    try {
      const sent = await conversationsApi.sendMessage(conversation.id, text, {
        client_message_id: clientMessageId,
        ...(files.length
          ? {
              attachments: files.map(({ data, filename, content_type }) => ({
                data,
                filename,
                content_type,
              })),
            }
          : {}),
      });
      setMessages((prev) =>
        upsertMessage(prev, {
          ...mapDirectMessageToChatMessage({ ...sent, client_message_id: clientMessageId }),
          pendingAttachments: undefined,
        })
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.client_message_id === clientMessageId ? { ...m, sendStatus: 'failed' } : m))
      );
      setSendError('Falha no envio da mensagem. Verifique sua conexão e tente novamente.');
    }
  };

  const handleSendMessage = async () => {
    const text = inputMessage.trim();
    if ((!text && !attachments.length) || sending) return;

    if (!conversation?.id) {
      setSendError('Conversa ainda não inicializada. Aguarde um instante ou tente recarregar.');
      return;
    }

    const clientMessageId = newClientMessageId();
    const files = attachments;
    const now = new Date();
    const optimistic: ChatMessage = {
      id: `temp-${clientMessageId}`,
      client_message_id: clientMessageId,
      sender: 'user',
      text,
      created_at: now.toISOString(),
      time: timeFormatter.format(now),
      read: false,
      sendStatus: 'sending',
      pendingAttachments: files,
    };

    forceScroll.current = true;
    setMessages((prev) => [...prev, optimistic]);
    setInputMessage('');
    setAttachments([]);
    setSending(true);
    setSendError(null);
    try {
      await deliver(clientMessageId, text, files);
    } finally {
      setSending(false);
      composerRef.current?.focus();
    }
  };

  const handleRetryMessage = async (msg: ChatMessage) => {
    if (!conversation?.id || sending || !msg.client_message_id) return;
    const clientMessageId = msg.client_message_id;
    setMessages((prev) =>
      prev.map((m) => (m.client_message_id === clientMessageId ? { ...m, sendStatus: 'sending' } : m))
    );
    setSending(true);
    setSendError(null);
    try {
      // Mesmo client_message_id: o backend devolve a mensagem existente se o 1º envio chegou.
      await deliver(clientMessageId, msg.text, msg.pendingAttachments || []);
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter envia só no desktop; no touch o envio é explícito. Respeita composição IME.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (isMobile) return;
    event.preventDefault();
    void handleSendMessage();
  };

  const applyQuickReply = (reply: string) => {
    // Sugestões preenchem o rascunho; o envio continua explícito.
    setInputMessage((current) => (current.trim() ? `${current.trim()} ${reply}` : reply));
    composerRef.current?.focus();
  };

  const quickReplies = isPublished
    ? ['Podemos melhorar o preço?', 'Tem desconto à vista?', 'Quais as condições de financiamento?']
    : [
        'Quando a proposta deve ficar pronta?',
        'Vocês precisam de alguma informação adicional?',
        'Gostaria de agendar uma visita técnica.',
      ];

  const sharedFiles = Array.from(
    new Map(
      messages.flatMap((message) =>
        (message.attachments || []).map(
          (att) =>
            [
              att.url || att.filename,
              { name: att.filename, size: formatBytes(att.byte_size), url: att.url || undefined },
            ] as const
        )
      )
    ).values()
  );

  const linkedProposals = conversation?.linked_proposals || [];
  const canCompose = Boolean(conversation?.id) && !sending;

  // No mobile o shell é fixo e acompanha o visual viewport (teclado aberto no iOS).
  const mobileShellStyle =
    isMobile && viewportHeight
      ? { height: `${viewportHeight}px`, top: `${viewportOffsetTop}px`, bottom: 'auto' }
      : undefined;

  return (
    <section
      data-chat-immersive="true"
      aria-label={`Conversa com ${proposal.company.name}`}
      style={mobileShellStyle}
      className={cn(
        'fixed inset-0 z-[70] flex flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100',
        'pt-[env(safe-area-inset-top,0px)]',
        'lg:static lg:z-auto lg:h-[calc(100dvh-var(--app-navbar-height,64px)-2.5rem)] lg:min-h-[560px] lg:rounded-xl lg:border lg:border-slate-200 lg:pt-0 dark:lg:border-slate-800'
      )}
    >
      {/* Header contextual (56 px) */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 px-2 dark:border-slate-800 lg:px-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar para a proposta"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white p-0.5 dark:border-slate-700">
          <CompanyMark proposal={proposal} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h1 className="truncate text-[15px] font-semibold leading-5">{proposal.company.name}</h1>
            {proposal.company.verified && (
              <span
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                title="Empresa verificada"
              >
                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Verificada</span>
              </span>
            )}
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            Proposta #{proposal.reference}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setContextOpen(true)}
          aria-label="Detalhes da proposta e arquivos"
          aria-expanded={contextOpen}
          aria-controls="proposal-chat-context"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
        >
          <Info className="h-5 w-5" />
        </button>
      </header>

      {/* Propostas vinculadas (uma conversa por comprador/empresa, N propostas) */}
      {linkedProposals.length > 1 && (
        <div className="flex h-11 shrink-0 items-center gap-2 overflow-x-auto border-b border-slate-200 px-3 scrollbar-none dark:border-slate-800">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Propostas vinculadas ({linkedProposals.length})
          </span>
          {linkedProposals.map((lp) => {
            const isCurrent = lp.id === proposal.id;
            return (
              <span
                key={lp.id}
                aria-current={isCurrent ? 'true' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs tabular-nums',
                  isCurrent
                    ? 'border-blue-200 bg-blue-50 font-semibold text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                )}
              >
                <span>#{lp.reference}</span>
                <span className="text-[10px] font-normal text-slate-400">
                  {lp.status === 'draft' ? 'Em preparação' : 'Recebida'}
                </span>
              </span>
            );
          })}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {/* Coluna principal: timeline + composer */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {loadError && (
            <div
              role="alert"
              className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{loadError}</span>
              </span>
              <button
                type="button"
                onClick={() => void loadConversation()}
                className="min-h-9 shrink-0 rounded-md border border-amber-300 bg-white px-2 text-[11px] font-bold hover:bg-amber-100"
              >
                Recarregar conversa
              </button>
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            <div
              ref={timelineRef}
              onScroll={handleTimelineScroll}
              role="log"
              aria-live="polite"
              aria-label="Histórico da conversa"
              className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-4"
            >
              {!messages.length && (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <MessageCircle className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {loadingConversation ? 'Carregando conversa...' : 'Nenhuma mensagem ainda'}
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                    {loadingConversation
                      ? 'Buscando histórico oficial com a empresa.'
                      : 'Envie uma mensagem para iniciar a conversa com a empresa.'}
                  </p>
                </div>
              )}

              <ol className="flex flex-col">
                {messages.map((m, index) => {
                  const isCompany = m.sender === 'company';
                  const previous = messages[index - 1];
                  const day = dayLabel(m.created_at);
                  const showDay = Boolean(day) && day !== dayLabel(previous?.created_at);
                  const grouped = !showDay && previous?.sender === m.sender;
                  const files = m.attachments?.length
                    ? m.attachments.map((att) => ({
                        key: att.url || att.filename,
                        name: att.filename,
                        size: formatBytes(att.byte_size),
                        url: att.url || undefined,
                      }))
                    : (m.pendingAttachments || []).map((att) => ({
                        key: att.filename,
                        name: att.filename,
                        size: formatBytes(att.byte_size),
                        url: undefined as string | undefined,
                      }));
                  return (
                    <li key={m.client_message_id || m.id} className="flex flex-col">
                      {showDay && (
                        <div className="my-3 flex justify-center">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {day}
                          </span>
                        </div>
                      )}
                      <div
                        className={cn(
                          'flex max-w-[85%] items-end gap-2',
                          grouped ? 'mt-0.5' : 'mt-2',
                          isCompany ? 'self-start' : 'flex-row-reverse self-end'
                        )}
                      >
                        {isCompany && (
                          <div
                            className={cn(
                              'h-7 w-7 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white p-0.5',
                              grouped && 'invisible'
                            )}
                            aria-hidden="true"
                          >
                            <CompanyMark proposal={proposal} />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1">
                          <div
                            className={cn(
                              'whitespace-pre-line break-words rounded-2xl px-3.5 py-2 text-[15px] leading-[22px]',
                              isCompany
                                ? 'rounded-bl-md bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                                : m.sendStatus === 'failed'
                                  ? 'rounded-br-md border border-red-200 bg-red-50 text-red-900'
                                  : 'rounded-br-md bg-blue-600 text-white'
                            )}
                          >
                            {m.text && <p>{m.text}</p>}
                            {files.map((att) => (
                              <div
                                key={att.key}
                                className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2 text-slate-800"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold">{att.name}</p>
                                    {att.size && (
                                      <p className="text-[11px] tabular-nums text-slate-500">{att.size}</p>
                                    )}
                                  </div>
                                </div>
                                {att.url && (
                                  <a
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Baixar ${att.name}`}
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                                  >
                                    <Download className="h-4 w-4" />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                          <div
                            className={cn(
                              'flex items-center gap-1 px-1 text-[11px] tabular-nums text-slate-500',
                              isCompany ? 'justify-start' : 'justify-end'
                            )}
                          >
                            <span>{m.time}</span>
                            {!isCompany && (
                              <span className="ml-0.5 inline-flex items-center">
                                {m.sendStatus === 'sending' && (
                                  <>
                                    <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                    <span className="sr-only">Enviando</span>
                                  </>
                                )}
                                {m.sendStatus === 'sent' && (
                                  <>
                                    <Check className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                    <span className="sr-only">Enviada</span>
                                  </>
                                )}
                                {m.sendStatus === 'read' && (
                                  <>
                                    <CheckCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                                    <span className="sr-only">Lida</span>
                                  </>
                                )}
                                {m.sendStatus === 'failed' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRetryMessage(m)}
                                    className="inline-flex min-h-8 items-center gap-1 font-semibold text-red-600 hover:text-red-700"
                                  >
                                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                                    <span>Tentar novamente</span>
                                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {unseenCount > 0 && (
              <button
                type="button"
                onClick={scrollToLatest}
                className="absolute bottom-3 left-1/2 inline-flex min-h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-blue-600 px-3 text-xs font-semibold text-white shadow-lg hover:bg-blue-700"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                {unseenCount === 1 ? '1 nova mensagem' : `${unseenCount} novas mensagens`}
              </button>
            )}
          </div>

          {/* Sugestões: preenchem o rascunho, não enviam */}
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-slate-100 px-3 py-2 scrollbar-none dark:border-slate-800">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => applyQuickReply(reply)}
                disabled={!conversation?.id}
                className="min-h-8 shrink-0 whitespace-nowrap rounded-full border border-blue-200 bg-white px-3 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300"
              >
                {reply}
              </button>
            ))}
          </div>

          {(sendError || attachmentError) && (
            <div
              role="alert"
              className="flex shrink-0 items-center justify-between gap-2 border-t border-red-100 bg-red-50 px-3 py-1.5 text-xs text-red-700"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{sendError || attachmentError}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSendError(null);
                  setAttachmentError(null);
                }}
                className="min-h-8 shrink-0 text-[11px] font-bold hover:underline"
              >
                Dispensar
              </button>
            </div>
          )}

          {attachments.length > 0 && (
            <ul
              aria-label="Anexos selecionados"
              className="flex shrink-0 gap-2 overflow-x-auto border-t border-slate-100 px-3 py-2 dark:border-slate-800"
            >
              {attachments.map((file, index) => (
                <li
                  key={`${file.filename}-${index}`}
                  className="flex max-w-[220px] shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1 pl-2 pr-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="truncate">{file.filename}</span>
                  <span className="shrink-0 tabular-nums text-slate-400">{formatBytes(file.byte_size)}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((current) => current.filter((_, i) => i !== index))}
                    aria-label={`Remover ${file.filename}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Composer ancorado */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="flex shrink-0 items-end gap-2 border-t border-slate-200 bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-2 dark:border-slate-800 dark:bg-slate-950 lg:px-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_ATTACHMENT_TYPES.join(',')}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="proposal-chat-file-input"
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!canCompose || attachments.length >= MAX_ATTACHMENTS}
              aria-label="Anexar arquivo"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800"
            >
              <Paperclip className="h-5 w-5" />
            </button>

            <label htmlFor="proposal-chat-composer" className="sr-only">
              Mensagem para {proposal.company.name}
            </label>
            <textarea
              id="proposal-chat-composer"
              ref={composerRef}
              rows={1}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder={!conversation?.id ? 'Inicializando canal seguro...' : 'Digite sua mensagem...'}
              disabled={!conversation?.id || sending}
              className="min-h-11 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base leading-6 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 lg:text-[15px]"
              style={{ maxHeight: COMPOSER_MAX_HEIGHT }}
            />

            <Button
              type="submit"
              disabled={(!inputMessage.trim() && !attachments.length) || !canCompose}
              size="icon"
              aria-label="Enviar mensagem"
              className="h-11 w-11 shrink-0 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>

        {/* Backdrop do painel de contexto (mobile) */}
        {contextOpen && (
          <button
            type="button"
            aria-label="Fechar detalhes"
            onClick={() => setContextOpen(false)}
            className="absolute inset-0 z-10 bg-slate-950/40 lg:hidden"
          />
        )}

        {/* Painel de contexto: lateral no desktop, drawer no mobile */}
        <aside
          id="proposal-chat-context"
          aria-label="Contexto da conversa"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setContextOpen(false);
          }}
          className={cn(
            'absolute inset-y-0 right-0 z-20 flex w-[min(360px,90vw)] flex-col overflow-y-auto border-l border-slate-200 bg-white transition-transform duration-200 motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-950',
            contextOpen ? 'translate-x-0' : 'invisible translate-x-full lg:visible',
            'lg:static lg:z-auto lg:w-80 lg:translate-x-0 xl:w-[340px]'
          )}
        >
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800 lg:hidden">
            <span className="text-sm font-semibold">Detalhes</span>
            <button
              type="button"
              onClick={() => setContextOpen(false)}
              aria-label="Fechar painel de detalhes"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-5 p-4">
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">
                {isPublished ? 'Resumo da proposta' : 'Resumo da solicitação'}
              </h2>

              {!isPublished ? (
                <>
                  <div className="space-y-1 rounded-lg border border-blue-100 bg-blue-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
                      <Clock className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                      <span>Sua proposta está em preparação</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      A empresa recebeu sua solicitação e está elaborando as condições comerciais.
                      Você já pode tirar dúvidas sobre o projeto pelo chat.
                    </p>
                  </div>
                  <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    <ContextRow label="Local do projeto" value={getProposalLocation(proposal)} />
                    {proposal.request?.project_profile && (
                      <ContextRow
                        label="Tipo de projeto"
                        value={getProposalSolutionLabel(proposal) || proposal.request.project_profile}
                      />
                    )}
                    <ContextRow label="Solicitação criada" value={formatDate(proposal.created_at)} />
                  </dl>
                  <Button
                    variant="outline"
                    onClick={onViewProposal}
                    className="h-11 w-full rounded-lg text-xs font-semibold text-blue-700"
                  >
                    Ver detalhes da solicitação
                  </Button>
                </>
              ) : (
                <>
                  {proposal.company.banner_url ? (
                    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-slate-100 bg-slate-100">
                      <Image
                        src={proposal.company.banner_url}
                        alt={`Imagem da proposta de ${proposal.company.name}`}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  ) : null}
                  <div>
                    <h3 className="text-sm font-semibold">{proposal.version?.title || 'Proposta comercial'}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{getProposalLocation(proposal)}</p>
                    {proposal.company.rating_avg ? (
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <span className="tabular-nums">{proposal.company.rating_avg.toFixed(1)}</span>
                        {proposal.company.reviews_count ? (
                          <span className="text-slate-400">({proposal.company.reviews_count} avaliações)</span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {power && <ContextRow icon label="Potência do sistema" value={power} />}
                    {generation && <ContextRow icon label="Geração estimada" value={generation} />}
                    <ContextRow label="Valor total" value={price.isAvailable ? price.formatted : 'Sob consulta'} />
                    {deadline && <ContextRow label="Prazo de instalação" value={deadline} />}
                    <ContextRow
                      label="Recebida em"
                      value={formatDate(proposal.published_at || proposal.created_at)}
                    />
                  </dl>
                  <Button
                    variant="outline"
                    onClick={onViewProposal}
                    className="h-11 w-full rounded-lg text-xs font-semibold text-blue-700"
                  >
                    Ver proposta completa
                  </Button>
                </>
              )}
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Arquivos compartilhados ({sharedFiles.length})</h2>
              {sharedFiles.length ? (
                <ul className="space-y-1.5">
                  {sharedFiles.map((f) => (
                    <li
                      key={f.url || f.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{f.name}</p>
                          {f.size && <p className="text-[11px] tabular-nums text-slate-400">{f.size}</p>}
                        </div>
                      </div>
                      {f.url && (
                        <a
                          href={f.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Baixar ${f.name}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-700">
                  Nenhum arquivo compartilhado nesta conversa.
                </p>
              )}
            </section>

            {(onMeeting || (onNegotiate && isPublished) || companyPhone) && (
              <section className="space-y-2">
                <h2 className="text-sm font-semibold">Ações</h2>
                <div className="grid gap-2">
                  {onMeeting && (
                    <Button
                      variant="outline"
                      onClick={onMeeting}
                      className="h-11 justify-start gap-2 rounded-lg text-xs font-semibold"
                    >
                      <CalendarClock className="h-4 w-4 text-blue-600" aria-hidden="true" />
                      Agendar reunião
                    </Button>
                  )}
                  {onNegotiate && isPublished && (
                    <Button
                      variant="outline"
                      onClick={onNegotiate}
                      className="h-11 justify-start gap-2 rounded-lg text-xs font-semibold"
                    >
                      <FileText className="h-4 w-4 text-blue-600" aria-hidden="true" />
                      Solicitar ajuste
                    </Button>
                  )}
                  {companyPhone && (
                    <Button variant="outline" asChild className="h-11 justify-start gap-2 rounded-lg text-xs font-semibold">
                      <a href={`tel:${companyPhone}`}>Ligar para empresa</a>
                    </Button>
                  )}
                </div>
              </section>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function ContextRow({ label, value, icon }: { label: string; value: string; icon?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="flex items-center gap-1.5 text-slate-500">
        {icon && <Zap className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="whitespace-nowrap text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
