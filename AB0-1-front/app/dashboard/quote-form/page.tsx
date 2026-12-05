'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Loader2,
  Lock,
  Palette,
  Plus,
  Send,
  Trash2,
  Monitor,
  Tablet,
  Smartphone,
  ChevronRight,
  BarChart3,
  ListTodo
} from 'lucide-react';
import RoleBasedDashboardLayout from '../components/RoleBasedDashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useCompanyContext } from '@/context/CompanyContext';
import { useAuth } from '@/contexts/AuthContext';
import { quoteFormApi, type QuoteFormStudioResponse } from '@/lib/api/quoteForm';
import { cn } from '@/lib/utils';
import { useCompanyDashboardCopy } from '@/components/i18n/useCompanyDashboardCopy';

type Field = { id: string; label: string; type: string; required: boolean };
type Step = { id: string; title: string; fields: Field[] };
type Editor = {
  steps: Step[];
  thank_you_config: { title: string; message: string };
  ui_config: { primary_color: string; logo_url: string; show_progress_bar: boolean; modal_radius: string };
};

const initial: Editor = {
  ui_config: { primary_color: '#2563eb', logo_url: '', show_progress_bar: true, modal_radius: 'rounded-xl' },
  steps: [{ id: 'contact', title: 'Sobre você', fields: [{ id: 'name', label: 'Como podemos chamar você?', type: 'text', required: true }] }],
  thank_you_config: { title: 'Obrigado!', message: 'Recebemos sua solicitação.' }
};

export default function QuoteFormStudioPage() {
  const { activeCompany } = useCompanyContext();
  const { user } = useAuth();
  const companyId = activeCompany?.id ?? user?.company_id;
  return <QuoteFormStudio key={String(companyId ?? 'none')} companyId={companyId ?? undefined} companyLogo={activeCompany?.logo_url} />;
}

function QuoteFormStudio({ companyId, companyLogo }: { companyId?: number | string; companyLogo?: string | null }) {
  const { t } = useCompanyDashboardCopy();
  const [tab, setTab] = useState<'questions' | 'appearance' | 'analytics'>('questions');
  const [deviceView, setDeviceView] = useState<'desktop' | 'tablet' | 'mobile'>('mobile');
  const [editor, setEditor] = useState<Editor>(initial);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [entitlement, setEntitlement] = useState<QuoteFormStudioResponse['entitlement']>();
  const [permissions, setPermissions] = useState<QuoteFormStudioResponse['permissions']>();
  const [companyData, setCompanyData] = useState<QuoteFormStudioResponse['company']>();
  const [publishing, setPublishing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  const revision = useRef(0);
  const savedRevision = useRef(0);
  const latest = useRef<Editor>(initial);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const canEdit = !loading && !loadError && entitlement?.can_customize === true && permissions?.can_edit === true;
  const canPublish = canEdit && entitlement?.can_publish === true && permissions?.can_publish === true;
  const logoToShow = editor.ui_config.logo_url || companyLogo || companyData?.logo_url;

  useEffect(() => {
    mounted.current = true;
    let current = true;
    setLoading(true);
    setLoadError(false);
    setEntitlement(undefined);
    setPermissions(undefined);
    if (!companyId) {
      setLoading(false);
      setLoadError(true);
      return () => { current = false; mounted.current = false; };
    }
    quoteFormApi.studio(companyId)
      .then(data => {
        if (!current) return;
        if (data.company && String(data.company.id) !== String(companyId)) throw new Error('Company mismatch');
        setEntitlement(data.entitlement);
        setPermissions(data.permissions);
        setCompanyData(data.company);
        const next = data.draft ? {
          ...initial, ...data.draft,
          ui_config: { ...initial.ui_config, ...data.draft.ui_config }
        } as Editor : initial;
        latest.current = next;
        setEditor(next);
      })
      .catch(() => { if (current) { setLoadError(true); setStatus('Não foi possível carregar o formulário'); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; mounted.current = false; };
  }, [companyId, retry]);

  // Serialize saves for this company only; late responses cannot update another editor.
  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const targetRevision = revision.current;
    const snapshot = latest.current;
    if (!companyId || targetRevision === savedRevision.current) return queue.current;
    const task = queue.current.catch(() => undefined).then(async () => {
      if (targetRevision <= savedRevision.current) return;
      if (mounted.current) setStatus('Salvando...');
      try {
        await quoteFormApi.save(companyId, {
          ui_config: snapshot.ui_config, steps: snapshot.steps, thank_you_config: snapshot.thank_you_config
        });
        savedRevision.current = targetRevision;
        if (mounted.current && revision.current === targetRevision) { setDirty(false); setStatus('Salvo'); }
      } catch (error) {
        if (mounted.current) { setDirty(true); setStatus('Não foi possível salvar'); }
        throw error;
      }
    });
    queue.current = task;
    return task;
  }, [companyId]);

  useEffect(() => () => {
    // Preserve the final pending edit on in-app navigation, scoped to the old company.
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (revision.current > savedRevision.current) void flush().catch(() => undefined);
  }, [flush]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = useCallback((change: (current: Editor) => Editor) => {
    if (!canEdit || publishing) return;
    const next = change(latest.current);
    latest.current = next;
    revision.current += 1;
    setEditor(next);
    setDirty(true);
    setStatus('Alterações pendentes');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush().catch(() => undefined); }, 800);
  }, [canEdit, publishing, flush]);

  const addField = () =>
    update((current) => ({
      ...current,
      steps: current.steps.map((step, index) =>
        index
          ? step
          : {
              ...step,
              fields: [
                ...step.fields,
                { id: `field-${Date.now()}`, label: 'Nova pergunta', type: 'text', required: false }
              ]
            }
      )
    }));

  const previewStyle = useMemo(
    () => ({ '--quote-primary': editor.ui_config.primary_color } as React.CSSProperties),
    [editor.ui_config.primary_color]
  );

  const publish = async () => {
    if (!companyId || !canPublish || publishing) return;
    setPublishing(true);
    try {
      await flush();
      if (!mounted.current) return;
      setStatus('Publicando...');
      await quoteFormApi.publish(companyId);
      if (mounted.current) setStatus('Publicado');
    } catch {
      if (mounted.current) setStatus('Falha ao publicar');
    } finally {
      if (mounted.current) setPublishing(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (status === 'Salvo') return t('✓ Todas as alterações salvas');
    if (status === 'Salvando...') return t('Salvando alterações...');
    if (status === 'Alterações pendentes') return t('Alterações pendentes...');
    return status ? t(status) : '';
  }, [status, t]);

  return (
    <RoleBasedDashboardLayout activeTab="quote-form">
      <div className="mx-auto min-w-0 max-w-7xl space-y-[var(--dashboard-section-gap,8px)]" style={previewStyle}>
        
        {/* ZONA A — Toolbar */}
        <div className="flex flex-col gap-2 border-b pb-2 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{t('Oportunidades')}</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-primary">{t('Formulário de Orçamento')}</span>
            </div>
            <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('Formulário de Orçamento')}</h1>
            <p className="text-sm text-muted-foreground">
              {t('Configure a experiência que seus clientes verão ao solicitar um orçamento.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span role="status" className="text-xs font-medium text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full">
              {statusLabel || t('Pronto')}
            </span>
            {dirty && <Button variant="outline" className="min-h-11" disabled={!canEdit || publishing} onClick={() => { void flush().catch(() => undefined); }}>{t('Salvar')}</Button>}
            <Button
              onClick={publish}
              disabled={!canPublish || publishing}
              className="min-h-11 bg-primary hover:bg-primary/95 text-primary-foreground transition-colors font-semibold"
            >
              <Send className="mr-2 h-4 w-4" />
              {t('Publicar')}
            </Button>
          </div>
        </div>

        {/* Feature Guard Card */}
        {loadError && <div role="alert" className="rounded-lg border p-3 text-sm">{t('Não foi possível carregar o formulário')} <Button variant="outline" onClick={() => { setStatus(''); setRetry(v => v+1); }}>{t('Tentar novamente')}</Button></div>}
        {!loading && !loadError && !canEdit && (
          <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/10">
            <CardContent className="flex items-center gap-3 p-5">
              <Lock className="text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <b className="text-amber-900 dark:text-amber-200">{t('Recurso disponível no plano elegível')}</b>
                <p className="text-xs text-amber-700/80 dark:text-amber-400/80">{t('Faça upgrade para personalizar e publicar seu formulário.')}</p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid min-w-0 gap-[var(--dashboard-section-gap,8px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] items-start">
          
          {/* ZONA B — Editor Panel */}
          <div className="space-y-6">
            <Card className="shadow-sm border border-slate-200/80 dark:border-slate-800">
              <CardHeader className="border-b bg-slate-50/50 dark:bg-slate-900/50 p-4">
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant={tab === 'questions' ? 'default' : 'outline'}
                    onClick={() => setTab('questions')}
                    size="sm"
                    className="min-h-11 font-semibold"
                  >
                    <ListTodo className="mr-1.5 h-4 w-4" />
                    {t('Perguntas')}
                  </Button>
                  <Button
                    variant={tab === 'appearance' ? 'default' : 'outline'}
                    onClick={() => setTab('appearance')}
                    size="sm"
                    className="min-h-11 font-semibold"
                  >
                    <Palette className="mr-1.5 h-4 w-4" />
                    {t('Aparência')}
                  </Button>
                  <Button
                    variant={tab === 'analytics' ? 'default' : 'outline'}
                    onClick={() => setTab('analytics')}
                    size="sm"
                    className="min-h-11 font-semibold"
                  >
                    <BarChart3 className="mr-1.5 h-4 w-4" />
                    {t('Métricas')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 p-[var(--dashboard-card-padding,10px)]">
                {loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="animate-spin h-6 w-6 text-primary" />
                  </div>
                ) : tab === 'questions' ? (
                  <div className="space-y-4">
                    {!canEdit && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-300 p-3 rounded-lg border border-amber-200/50 mb-2">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('Perguntas em modo de visualização. Faça upgrade para editar.')}</span>
                      </div>
                    )}
                    {editor.steps.map((step, index) => (
                      <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950 shadow-sm" key={step.id}>
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-muted-foreground">{t('Nome do Passo')}</label>
                          <Input
                            value={step.title}
                            disabled={!canEdit || publishing}
                            onChange={(e) =>
                              update((c) => ({
                                ...c,
                                steps: c.steps.map((s, i) => (i === index ? { ...s, title: e.target.value } : s))
                              }))
                            }
                            aria-label={t('Nome do Passo') + ' ' + (index + 1)}
                            className="min-h-11 text-base sm:text-sm font-medium"
                          />
                        </div>

                        <div className="space-y-3">
                          <label className="text-xs font-bold uppercase text-muted-foreground">{t('Campos e Perguntas')}</label>
                          {step.fields.map((field, fieldIndex) => (
                            <div className="flex gap-2 items-center" key={field.id}>
                              <Input
                                value={field.label}
                                disabled={!canEdit || publishing}
                                onChange={(e) =>
                                  update((c) => ({
                                    ...c,
                                    steps: c.steps.map((s, i) =>
                                      i === index
                                        ? {
                                            ...s,
                                            fields: s.fields.map((f, j) =>
                                              j === fieldIndex ? { ...f, label: e.target.value } : f
                                            )
                                          }
                                        : s
                                    )
                                  }))
                                }
                                className="bg-slate-50/50 dark:bg-slate-900/50 text-sm"
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={!canEdit || publishing}
                                onClick={() =>
                                  update((c) => ({
                                    ...c,
                                    steps: c.steps.map((s, i) =>
                                      i === index ? { ...s, fields: s.fields.filter((_, j) => j !== fieldIndex) } : s
                                    )
                                  }))
                                }
                                aria-label={t('Remover pergunta') + ': ' + field.label}
                                className="h-11 w-11 hover:bg-red-50 hover:text-red-500 shrink-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>

                        <Button variant="outline" size="sm" onClick={addField} disabled={!canEdit || publishing} className="w-full mt-2 border-dashed">
                          <Plus className="mr-1.5 h-4 w-4" />
                          {t('Adicionar pergunta')}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : tab === 'appearance' ? (
                  <div className="space-y-5">
                    {!canEdit && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-300 p-3 rounded-lg border border-amber-200/50 mb-2">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('Aparência em modo de visualização. Faça upgrade para editar.')}</span>
                      </div>
                    )}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-foreground">{t('Cor primária da marca')}</label>
                      <div className="flex gap-3 items-center">
                        <Input
                          type="color"
                          value={editor.ui_config.primary_color}
                          disabled={!canEdit || publishing}
                          onChange={(e) =>
                            update((c) => ({ ...c, ui_config: { ...c.ui_config, primary_color: e.target.value } }))
                          }
                          className="h-10 w-16 p-1 cursor-pointer shrink-0 border-2 rounded-lg"
                        />
                        <Input
                          type="text"
                          value={editor.ui_config.primary_color}
                          disabled={!canEdit || publishing}
                          onChange={(e) =>
                            update((c) => ({ ...c, ui_config: { ...c.ui_config, primary_color: e.target.value } }))
                          }
                          className="font-mono uppercase text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold">{t('URL do logo da empresa')}</label>
                      <Input
                        value={editor.ui_config.logo_url}
                        disabled={!canEdit || publishing}
                        onChange={(e) => update((c) => ({ ...c, ui_config: { ...c.ui_config, logo_url: e.target.value } }))}
                        placeholder="https://..."
                        className="text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-semibold">{t('Título de conclusão')}</label>
                      <Input
                        value={editor.thank_you_config.title}
                        disabled={!canEdit || publishing}
                        onChange={(e) =>
                          update((c) => ({ ...c, thank_you_config: { ...c.thank_you_config, title: e.target.value } }))
                        }
                        className="text-sm"
                      />
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <input
                        type="checkbox"
                        id="show-progress"
                        checked={editor.ui_config.show_progress_bar}
                        disabled={!canEdit || publishing}
                        onChange={(e) =>
                          update((c) => ({ ...c, ui_config: { ...c.ui_config, show_progress_bar: e.target.checked } }))
                        }
                        className="h-4.5 w-4.5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer disabled:opacity-50"
                      />
                      <label htmlFor="show-progress" className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50">
                        {t('Exibir barra de progresso do funil')}
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border">
                        <span className="text-xs font-semibold text-muted-foreground block uppercase">{t('Visualizações')}</span>
                        <span className="text-[22px] font-semibold tabular-nums mt-1 block">—</span>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border">
                        <span className="text-xs font-semibold text-muted-foreground block uppercase">{t('Enviados')}</span>
                        <span className="text-[22px] font-semibold tabular-nums mt-1 block">—</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border flex justify-between items-center">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground block uppercase">{t('Conversão')}</span>
                        <span className="text-[22px] font-semibold tabular-nums mt-1 block">—</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{t('Métricas indisponíveis')}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ZONA C — Live Preview Column (Sticky) */}
          <div className="min-w-0 xl:sticky xl:top-24 self-start space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-primary" />
                {t('Pré-visualização ao vivo')}
              </span>
              <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
                <Button
                  size="icon"
                  variant={deviceView === 'desktop' ? 'secondary' : 'ghost'}
                  onClick={() => setDeviceView('desktop')}
                  className="h-11 w-11 rounded-md"
                  title={t('Visualização Desktop')}
                >
                  <Monitor className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={deviceView === 'tablet' ? 'secondary' : 'ghost'}
                  onClick={() => setDeviceView('tablet')}
                  className="h-11 w-11 rounded-md"
                  title={t('Visualização Tablet')}
                >
                  <Tablet className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant={deviceView === 'mobile' ? 'secondary' : 'ghost'}
                  onClick={() => setDeviceView('mobile')}
                  className="h-11 w-11 rounded-md"
                  title={t('Visualização Mobile')}
                >
                  <Smartphone className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Device Wrapper */}
            <div className="flex justify-center transition-all duration-300">
              <div
                className={cn(
                  "border border-slate-200/80 dark:border-slate-800 rounded-3xl bg-slate-950 p-3 shadow-xl transition-all duration-300 flex flex-col items-center",
                  deviceView === 'desktop' ? 'w-full min-w-0' : deviceView === 'tablet' ? 'w-full max-w-[380px]' : 'w-full max-w-[310px]'
                )}
              >
                {/* Simulated smartphone notch or status bar details */}
                <div className="w-full flex justify-between items-center px-4 pb-2.5 text-[10px] text-white/50 font-mono">
                  <span>9:41</span>
                  <div className="w-16 h-4 bg-black rounded-full absolute left-1/2 transform -translate-x-1/2 hidden md:block" />
                  <div className="flex items-center gap-1">
                    <span>5G</span>
                    <span className="w-3 h-2 bg-white/70 rounded-xs" />
                  </div>
                </div>

                 <div className={cn(
                  "w-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 rounded-2xl p-5 space-y-6 shadow-inner min-h-[360px] flex flex-col justify-between relative overflow-hidden",
                  !canEdit && "pt-8"
                )}>
                  {!canEdit && (
                    <div className="absolute top-0 right-0 left-0 bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-500/20 py-1.5 text-center text-[9px] font-bold text-amber-700 dark:text-amber-400 select-none tracking-wider uppercase z-10">
                      {t('Demonstração')}
                    </div>
                  )}
                  <div className="space-y-5">
                    {/* Header preview */}
                    <div className="text-center space-y-3">
                      {logoToShow ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logoToShow}
                          alt="Logo Preview"
                          className="mx-auto h-12 w-12 rounded-full object-cover border-2 shadow-sm"
                        />
                      ) : (
                        <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400">
                          LOGO
                        </div>
                      )}
                      <div>
                        <h2 className="text-lg font-bold tracking-tight">{editor.steps[0]?.title || t('Título')}</h2>
                        <p className="text-xs text-muted-foreground mt-1">{t('Preencha seus dados para receber uma proposta.')}</p>
                      </div>
                    </div>

                    {/* Progress bar preview */}
                    {editor.ui_config.show_progress_bar && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-muted-foreground uppercase">
                          <span>{t('Progresso')}</span>
                          <span>25%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-300" style={{ backgroundColor: editor.ui_config.primary_color, width: '25%' }} />
                        </div>
                      </div>
                    )}

                    {/* Fields Preview */}
                    <div className="space-y-4">
                      {editor.steps[0]?.fields.map((field) => (
                        <div key={field.id} className="space-y-1">
                          <label className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                            {field.label}
                            {field.required && <span className="text-destructive ml-0.5">*</span>}
                          </label>
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-2.5 text-xs text-slate-400">
                            {t('Digite sua resposta...')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    className="w-full text-white shadow-sm font-semibold"
                    style={{ backgroundColor: editor.ui_config.primary_color }}
                  >
                    <Check className="mr-1.5 h-4 w-4" />
                    {t('Continuar')}
                  </Button>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </RoleBasedDashboardLayout>
  );
}
