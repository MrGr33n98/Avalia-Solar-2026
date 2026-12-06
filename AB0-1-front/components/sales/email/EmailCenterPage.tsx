'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useVisibleInterval } from '@/hooks/useVisibleInterval';
import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import SalesLayoutWrapper from '@/components/sales/layout/SalesLayoutWrapper';
import EmailComposerModal from './EmailComposerModal';
import EmailEngagementBadges, {
  EVENT_LABELS,
  SIGNAL_CLASS_LABELS,
  type EmailEngagement,
} from './EmailEngagementBadges';

type EmailEvent = {
  event_type?: string;
  source?: string;
  signal_class?: string | null;
  url?: string | null;
  occurred_at?: string;
  title?: string;
  at?: string;
};
type EmailMessage = {
  id: number;
  subject: string;
  from_email: string;
  to_email: string;
  status: string;
  delivery_status?: string | null;
  engagement_status?: string | null;
  body_text?: string;
  body_html?: string;
  contact_name?: string;
  account_name?: string;
  created_at?: string;
  open_count: number;
  click_count: number;
  engagement?: EmailEngagement;
  events?: EmailEvent[];
};

const STATUS_LABELS: Record<string, string> = {
  draft: 'Rascunho',
  queued: 'Enfileirado',
  sending: 'Enviando',
  sent: 'Enviado',
  delivered: 'Entregue',
  delayed: 'Entrega atrasada',
  bounced: 'Rejeitado (bounce)',
  failed: 'Falhou',
};

const STATUS_TONES: Record<string, string> = {
  delivered: 'bg-emerald-100 text-emerald-800',
  bounced: 'bg-red-100 text-red-800',
  failed: 'bg-red-100 text-red-800',
  delayed: 'bg-amber-100 text-amber-800',
};

const formatDateTime = (value?: string) =>
  value
    ? new Date(value).toLocaleString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

export default function EmailCenterPage({ hideLayoutWrapper = false }: { hideLayoutWrapper?: boolean } = {}) {
  const { t } = useDashboardCopy();
  const [activeFolder, setActiveFolder] = useState<
    'inbox' | 'sent' | 'drafts' | 'scheduled' | 'templates' | 'analytics'
  >('inbox');
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<EmailMessage | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<EmailMessage | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [bodyViewMode, setBodyViewMode] = useState<'html' | 'text'>('html');

  const fetchMessages = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch(`/api/v1/sales/emails?page=${page}&per_page=25`, {
        credentials: 'include',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });
      if (response.status !== 304 && !response.ok) {
        throw new Error('Não foi possível carregar os e-mails reais.');
      }
      const data = await response.json();
      const list: EmailMessage[] = data.emails ?? [];
      setMessages(list);
      setTotalPages(data.meta?.total_pages ?? 1);
      setSelectedId((current) =>
        list.some((item) => item.id === current) ? current : (list[0]?.id ?? null)
      );
    } catch (err) {
      console.error('Erro ao carregar mensagens:', err);
      setError(err instanceof Error ? err.message : 'Erro ao carregar e-mails.');
      setMessages([]);
      setSelectedId(null);
    }
  }, [page]);

  // A listagem é leve (sem eventos/corpo). O detalhe vem de GET /emails/:id.
  const fetchDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/v1/sales/emails/${id}`, {
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Não foi possível carregar o detalhe do e-mail.');
      const data = await response.json();
      setDetail(data.email ?? null);
    } catch (err) {
      console.error('Erro ao carregar detalhe do e-mail:', err);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages();
  }, [activeFolder, fetchMessages]);
  // Atualização periódica só com a aba visível.
  useVisibleInterval(fetchMessages, 10000);

  useEffect(() => {
    if (selectedId == null) {
      setDetail(null);
      return;
    }
    fetchDetail(selectedId);
  }, [selectedId, fetchDetail]);
  useVisibleInterval(() => {
    if (selectedId != null) fetchDetail(selectedId);
  }, selectedId == null ? null : 15000);

  // Detalhe (quando já carregado para o id atual) sobrepõe os dados leves da listagem.
  useEffect(() => {
    const base = messages.find((item) => item.id === selectedId) ?? null;
    setSelectedMessage(
      base ? { ...base, ...(detail && detail.id === base.id ? detail : {}) } : null
    );
  }, [messages, selectedId, detail]);

  const filteredMessages = messages.filter((m) => {
    const folderMatches =
      activeFolder === 'inbox'
        ? true
        : activeFolder === 'sent'
          ? ['sent', 'delivered', 'bounced', 'failed'].includes(m.status)
          : activeFolder === 'drafts'
            ? m.status === 'draft'
            : activeFolder === 'scheduled'
              ? m.status === 'scheduled'
              : false;
    const queryMatches = search
      ? m.subject.toLowerCase().includes(search.toLowerCase()) ||
        m.to_email.toLowerCase().includes(search.toLowerCase())
      : true;
    return folderMatches && queryMatches;
  });

  return (
    <SalesLayoutWrapper>
      <div className="flex flex-col h-[calc(100vh-80px)] font-sans bg-slate-50/50 -m-6 p-6">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-5 border-b border-slate-200/80 bg-white px-6 py-4 rounded-2xl shadow-2xs mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-900 border border-indigo-100">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                Plataforma de Mensageria CRM Unificada
                <Badge className="bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                  Dados reais
                </Badge>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Central de e-mails comerciais com rastreamento de aberturas, cliques e threads
                integradas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchMessages}
              className="h-10 text-xs font-semibold text-slate-700 border-slate-200 rounded-xl"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-2 text-slate-500" /> {t('Atualizar')}
            </Button>
            <Button
              onClick={() => setComposerOpen(true)}
              className="h-10 px-5 text-xs font-bold bg-indigo-900 hover:bg-indigo-950 text-white rounded-xl shadow-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Escrever E-mail
            </Button>
          </div>
        </div>

        {/* 3-PANE ARCHITECTURE */}
        <div className="grid grid-cols-12 gap-5 flex-1 overflow-hidden">
          {/* PANE 1: FOLDERS & NAVIGATION (2 Cols) */}
          <div className="col-span-12 md:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-3 space-y-1.5 shadow-2xs flex flex-col justify-between">
            <div className="space-y-1">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Caixas & Pastas
              </p>
              <button
                onClick={() => setActiveFolder('inbox')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'inbox'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Inbox className="w-4 h-4 text-indigo-600" /> Entrada
                </span>
              </button>

              <button
                onClick={() => setActiveFolder('sent')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'sent'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Send className="w-4 h-4 text-emerald-600" /> Enviados
                </span>
              </button>

              <button
                onClick={() => setActiveFolder('drafts')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'drafts'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-amber-600" /> Rascunhos
                </span>
              </button>

              <button
                disabled
                aria-disabled="true"
                title="Disponível quando houver dados reais nesta caixa"
                onClick={() => setActiveFolder('scheduled')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'scheduled'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-sky-600" /> Agendados
                </span>
              </button>

              <button
                disabled
                aria-disabled="true"
                title="Disponível quando houver dados reais nesta caixa"
                onClick={() => setActiveFolder('templates')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'templates'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-purple-600" /> Modelos
                </span>
              </button>

              <button
                disabled
                aria-disabled="true"
                title="Disponível quando houver dados reais nesta caixa"
                onClick={() => setActiveFolder('analytics')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFolder === 'analytics'
                    ? 'bg-indigo-50 text-indigo-950 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="w-4 h-4 text-blue-600" /> Métricas
                </span>
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-center space-y-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">
                Status SES Provider
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Status não verificado nesta tela
              </span>
            </div>
          </div>

          {/* PANE 2: MESSAGES LIST (4 Cols) */}
          <div className="col-span-12 md:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col shadow-2xs overflow-hidden">
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <Input
                placeholder="Buscar por assunto ou e-mail..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 pl-9 text-xs border-slate-200 bg-slate-50 focus:bg-white rounded-xl"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredMessages.map((m) => (
                <div
                  key={m.id}
                  onClick={() => setSelectedId(m.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedId === m.id
                      ? 'border-indigo-600 bg-indigo-50/40 shadow-2xs'
                      : 'border-slate-200/70 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {m.contact_name || m.to_email}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatDateTime(m.created_at)}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 truncate mt-1">{m.subject}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                    {m.body_text}
                  </p>
                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100/80">
                    <span className="text-[10px] text-indigo-700 font-medium">
                      {m.account_name}
                    </span>
                    <EmailEngagementBadges
                      engagement={m.engagement}
                      openCount={m.open_count}
                      clickCount={m.click_count}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Anterior
              </Button>
              <span className="text-slate-500">
                Página {page} de {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>

          {/* PANE 3: THREAD VIEWER (6 Cols) */}
          <div className="col-span-12 md:col-span-6 bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between shadow-2xs overflow-hidden">
            {error ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm font-semibold text-red-700">{error}</p>
                <Button variant="outline" size="sm" onClick={fetchMessages}>
                  Tentar novamente
                </Button>
              </div>
            ) : selectedMessage ? (
              <div className="flex-1 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-5">
                  {/* Header info */}
                  <div className="pb-4 border-b border-slate-100">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-bold text-slate-900 leading-snug">
                        {selectedMessage.subject}
                      </h2>
                      <Badge
                        className={`${STATUS_TONES[selectedMessage.status] ?? 'bg-slate-100 text-slate-700'} text-[10px] font-bold shrink-0`}
                      >
                        {STATUS_LABELS[selectedMessage.status] ||
                          selectedMessage.status ||
                          'Desconhecido'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-900">
                        {selectedMessage.contact_name}
                      </span>
                      <span className="text-slate-400">&lt;{selectedMessage.to_email}&gt;</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-indigo-700 font-medium">
                        {selectedMessage.account_name}
                      </span>
                    </div>
                  </div>

                  {/* Body Content with HTML / Text switcher */}
                  <div className="space-y-2">
                    {selectedMessage.body_html && selectedMessage.body_text && (
                      <div className="flex items-center justify-end gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setBodyViewMode('html')}
                          className={`px-2 py-0.5 rounded font-medium transition-colors ${
                            bodyViewMode === 'html'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Visualização (HTML)
                        </button>
                        <span className="text-slate-300">•</span>
                        <button
                          type="button"
                          onClick={() => setBodyViewMode('text')}
                          className={`px-2 py-0.5 rounded font-medium transition-colors ${
                            bodyViewMode === 'text'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Texto Puro
                        </button>
                      </div>
                    )}

                    {selectedMessage.body_html && bodyViewMode === 'html' ? (
                      <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs">
                        <iframe
                          title="Visualização do E-mail"
                          srcDoc={`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:13px;color:#1e293b;line-height:1.55;padding:16px;margin:0;}a{color:#2563eb;}table{border-collapse:collapse;}img{max-width:100%;height:auto;}</style></head><body>${selectedMessage.body_html}</body></html>`}
                          className="w-full min-h-[380px] border-0"
                          sandbox="allow-same-origin allow-popups"
                        />
                      </div>
                    ) : selectedMessage.body_text ? (
                      <div className="p-4 bg-slate-50/60 rounded-xl border border-slate-200/60 text-xs leading-relaxed text-slate-800 space-y-3 whitespace-pre-line font-sans">
                        {selectedMessage.body_text}
                      </div>
                    ) : (
                      <div className="p-8 text-center text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 text-xs">
                        Nenhum conteúdo de texto disponível para esta mensagem.
                      </div>
                    )}
                  </div>

                  {/* Engajamento + histórico real de eventos */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Engajamento e histórico
                      </h4>
                      <EmailEngagementBadges
                        engagement={selectedMessage.engagement}
                        openCount={selectedMessage.open_count}
                        clickCount={selectedMessage.click_count}
                      />
                    </div>
                    <div className="space-y-2">
                      {detailLoading && !selectedMessage.events && (
                        <p className="text-[11px] text-slate-400">Carregando histórico…</p>
                      )}
                      {selectedMessage.events?.length === 0 && (
                        <p className="text-[11px] text-slate-400">Nenhum evento registrado ainda.</p>
                      )}
                      {selectedMessage.events?.map((evt, idx) => (
                        <div
                          key={`${evt.event_type}-${evt.occurred_at}-${idx}`}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/60 text-xs"
                        >
                          <span className="flex flex-col gap-0.5 font-medium text-slate-700">
                            <span className="flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              {EVENT_LABELS[evt.event_type ?? ''] || evt.event_type || evt.title}
                            </span>
                            {evt.signal_class && (
                              <span className="pl-5 text-[10px] font-normal text-slate-500">
                                Classificação: {SIGNAL_CLASS_LABELS[evt.signal_class] ?? evt.signal_class}
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {formatDateTime(evt.occurred_at || evt.at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Quick Reply Box */}
                <div className="pt-4 border-t border-slate-100 mt-5">
                  <Input
                    placeholder="Escreva uma resposta rápida..."
                    className="h-11 text-xs border-slate-300 rounded-xl px-4"
                  />
                  <div className="flex justify-end mt-2.5">
                    <Button
                      size="sm"
                      onClick={() => setComposerOpen(true)}
                      className="h-9 px-4 bg-indigo-900 text-white font-bold text-xs rounded-lg"
                    >
                      Responder Thread
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <Mail className="w-12 h-12 mb-2" />
                <p className="text-xs font-semibold">
                  Selecione uma mensagem para visualizar a conversa
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* COMPOSER MODAL */}
      <EmailComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSuccess={fetchMessages}
      />
    </SalesLayoutWrapper>
  );
}
