'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { X, Minimize2, RotateCcw, Star, Search, FileText, ChevronRight } from 'lucide-react';
import { useChatSession } from '@/hooks/useChatSession';
import { useAppExperience } from '@/hooks/useAppExperience';
import { useComparison } from '@/hooks/useComparison';
import { track } from '@/lib/analytics/lazy';
import { OPEN_COMPARISON_DOCK_EVENT } from '@/lib/floating-widget-events';

// Feature flags para controle do comportamento dos cards e CTAs
const MOBIVOLT_COMPANY_CARDS_ENABLED = true;

import ChatCompanyRecommendations from './ChatCompanyRecommendations';
import ChatLeadQualificationWizard, {
  ChatLeadQualificationSubmission,
  ChatLeadVertical
} from './ChatLeadQualificationWizard';
import MarkdownRenderer from './MarkdownRenderer';
import MobiVoltDiscoveryMenu, { DiscoveryAction } from './MobiVoltDiscoveryMenu';
import MobiVoltSolarWizard from './MobiVoltSolarWizard';
import MobiVoltEvWizard from './MobiVoltEvWizard';
import MobiVoltReengagementPrompt from './MobiVoltReengagementPrompt';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { CommunicationSurfaceManager, useCommunicationSurface } from '@/lib/communication-surface-manager';
import { WIDGET_POSITION_CLASSES } from '@/lib/floating-widgets-positioning';

type ChatInviteAction = {
  label: string;
  kind: 'message' | 'qualification';
  message?: string;
  vertical?: ChatLeadVertical;
  icon3d?: string;
};

const CHAT_INVITE_DISMISSED_KEY = 'mobivolt_chat_invite_dismissed';
const CHAT_INVITE_DELAY_MS = 3000;
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

export default function ChatWidget() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const router = useRouter();
  const { isPwa, isMobile } = useAppExperience();
  const pathname = usePathname();
  const [assistantSlot, setAssistantSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const sync = () => setAssistantSlot(media.matches ? document.querySelector<HTMLElement>('[data-testid="category-assistant-slot"]') : null);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [pathname]);
  const { isBlocked } = useCommunicationSurface('mobivolt');
  const {
    isOpen,
    setIsOpen,
    session,
    messages,
    isLoading,
    showLeadForm,
    setShowLeadForm,
    hasLeadCaptured,
    agentTyping,
    setHasLeadCaptured,
    startSession,
    sendMessage,
    stopGeneration,
    sendFeedback,
    submitLead,
    setTyping,
    clearSession
  } = useChatSession();

  const [input, setInput] = useState('');

  useEffect(() => {
    if (isOpen) CommunicationSurfaceManager.open('mobivolt');
    else CommunicationSurfaceManager.close('mobivolt');
  }, [isOpen]);

  useEffect(() => { if (isBlocked && isOpen) setIsOpen(false); }, [isBlocked, isOpen, setIsOpen]);
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetInactivityTimer = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }

    if (messages.length > 0) {
      idleTimerRef.current = setTimeout(() => {
        clearSession();
        setIsOpen(false);
      }, INACTIVITY_TIMEOUT_MS);
    }
  }, [messages.length, clearSession, setIsOpen]);

  // Reset timer on messages change or when the widget is open/active
  useEffect(() => {
    if (isOpen) {
      resetInactivityTimer();
    }

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [isOpen, messages.length, resetInactivityTimer]);

  const [qualificationVertical, setQualificationVertical] = useState<ChatLeadVertical | null>(null);
  const [submittedLead, setSubmittedLead] = useState<ChatLeadQualificationSubmission | null>(null);

  // Estados locais para telemetria de cliques comerciais e comparação
  const [clickedCompanyId, setClickedCompanyId] = useState<number | null>(null);
  const [selectedCompanyForQuote, setSelectedCompanyForQuote] = useState<number | null>(null);

  // Estado global de comparação (compartilhado com ComparisonFloatingBar)
  const {
    comparisonList,
    addToComparison,
    removeFromComparison,
    count: comparisonCount,
    maxComparison,
  } = useComparison();
  const comparedCompanyIds = comparisonList.map((c) => c.id);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [showInviteBubble, setShowInviteBubble] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [showCompactHelp, setShowCompactHelp] = useState(false);
  const [pendingInviteAction, setPendingInviteAction] = useState<ChatInviteAction | null>(null);

  // Estados para Fase 4A - Discovery Guiado
  const [activeWizard, setActiveWizard] = useState<'solar' | 'ev' | null>(null);
  const [, setWizardAnswers] = useState<Record<string, string>>({});
  const [showDiscoveryMenu, setShowDiscoveryMenu] = useState(false);
  const [reengagementVariant, setReengagementVariant] = useState<'idle_30s' | 'idle_60s' | 'after_companies' | null>(null);
  const [showReengagementPrompt, setShowReengagementPrompt] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [canShowInvite, setCanShowInvite] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const compactHelpId = 'mobivolt-ai-compact-help';

  const allCompanies = messages
    .filter(msg => msg.metadata?.type === 'company_recommendations')
    .flatMap(msg => msg.metadata?.companies || []);

  // Após envio lead, confirmação fica antes cards novo match.
  const latestRecommendationIndex = messages.reduce((latest, message, index) =>
    message.metadata?.type === 'company_recommendations' ? index : latest,
    -1
  );

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, showLeadForm]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setCanShowInvite(Boolean(localStorage.getItem('avaliasolar_consent')));

    const syncConsent = () => {
      setCanShowInvite(Boolean(localStorage.getItem('avaliasolar_consent')));
    };

    window.addEventListener('consent-changed', syncConsent);
    return () => window.removeEventListener('consent-changed', syncConsent);
  }, []);

  useEffect(() => {
    if (isOpen || typeof window === 'undefined' || !canShowInvite) return;
    if (window.sessionStorage.getItem(CHAT_INVITE_DISMISSED_KEY) === 'true') return;

    const timer = window.setTimeout(() => {
      setShowInviteBubble(true);
    }, CHAT_INVITE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [canShowInvite, isOpen]);

  useEffect(() => {
    const closeAssistantPanel = () => {
      if (!window.matchMedia('(max-width: 639px)').matches) return;
      setShowCompactHelp(false);
      setIsOpen(false);
    };

    window.addEventListener(OPEN_COMPARISON_DOCK_EVENT, closeAssistantPanel);
    return () => window.removeEventListener(OPEN_COMPARISON_DOCK_EVENT, closeAssistantPanel);
  }, [setIsOpen]);

  const dismissInviteBubble = useCallback(() => {
    setShowInviteBubble(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(CHAT_INVITE_DISMISSED_KEY, 'true');
    }
  }, []);

  // Handlers para Fase 4A - Discovery Guiado
  const handleDiscoveryActionSelect = useCallback((action: DiscoveryAction) => {
    track('mobivolt_discovery_action_selected', {
      action_id: action.id,
      action_label: action.label,
      action_kind: action.kind,
      vertical: action.vertical
    });

    if (action.kind === 'solar') {
      setActiveWizard('solar');
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'ev') {
      setActiveWizard('ev');
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'reviews') {
      sendMessage('Quero ver avaliações de empresas bem avaliadas.');
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'compare') {
      sendMessage('Quero comparar empresas para escolher com mais segurança.');
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'quote') {
      setQualificationVertical('solar');
      setShowLeadForm(true);
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'explain') {
      sendMessage('Quero explicar brevemente o que preciso.');
      setShowDiscoveryMenu(false);
    } else if (action.kind === 'human') {
      sendMessage('Gostaria de falar com um atendente humano.');
      setShowDiscoveryMenu(false);
    }
  }, [sendMessage, setShowLeadForm]);

  const handleSolarWizardComplete = useCallback((answers: Record<string, string>) => {
    setWizardAnswers(answers);
    setActiveWizard(null);
    track('mobivolt_solar_wizard_completed', { answers_count: Object.keys(answers).length });

    // Mensagem de confirmação temporária (Fase 4B buscará empresas reais)
    sendMessage('Completei as informações para energia solar. Posso buscar empresas compatíveis?');
  }, [sendMessage]);

  const handleEvWizardComplete = useCallback((answers: Record<string, string>) => {
    setWizardAnswers(answers);
    setActiveWizard(null);
    track('mobivolt_ev_wizard_completed', { answers_count: Object.keys(answers).length });

    // Mensagem de confirmação temporária (Fase 4B buscará empresas reais)
    sendMessage('Completei as informações para mobilidade elétrica. Posso buscar empresas compatíveis?');
  }, [sendMessage]);

  const handleResetSession = useCallback(() => {
    setWizardAnswers({});
    setActiveWizard(null);
    setShowDiscoveryMenu(false);
    setShowReengagementPrompt(false);
    setReengagementVariant(null);
    clearSession();
    setIsOpen(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(CHAT_INVITE_DISMISSED_KEY);
    }
    track('mobivolt_session_reset_confirmed', {});
  }, [clearSession, setIsOpen]);

  const handleToggle = () => {
    const isSmallScreen = typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;
    const surface = isSmallScreen ? 'mobile' : 'desktop';

    if (isOpen) {
      setIsOpen(false);
      track('ai_chat_closed', { surface, widget_id: 'mobivolt' });
      return;
    }

    setShowInviteBubble(false);
    setShowCompactHelp(false);
    setIsOpen(true);
    track('ai_chat_opened', { surface, widget_id: 'mobivolt' });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setTyping(false);
    setInput('');
  };

  const handleQuickReply = (text: string) => {
    if (isLoading) return;
    sendMessage(text);
  };

  const getActiveVertical = (): ChatLeadVertical => {
    if (qualificationVertical) return qualificationVertical;
    return session?.vertical === 'electric_mobility' ? 'electric_mobility' : 'solar';
  };

  const handleStartQualification = async (vertical: ChatLeadVertical) => {
    setQualificationVertical(vertical);
    setShowLeadForm(true);
    track('mobivolt_guided_qualification_started', { vertical });
    await startSession(vertical, window.location.href);
  };

  const executeInviteAction = (action: ChatInviteAction) => {
    if (action.kind === 'qualification') {
      void handleStartQualification(action.vertical || getActiveVertical());
      return;
    }

    if (action.message) {
      sendMessage(action.message);
    }
  };

  const handleInviteAction = (action: ChatInviteAction) => {
    dismissInviteBubble();
    setIsOpen(true);
    track('mobivolt_invite_action_clicked', {
      action_label: action.label,
      action_kind: action.kind
    });

    if (!hasAcceptedTerms) {
      setPendingInviteAction(action);
      return;
    }

    executeInviteAction(action);
  };

  const handleAcceptTerms = () => {
    setHasAcceptedTerms(true);
    if (pendingInviteAction) {
      const action = pendingInviteAction;
      setPendingInviteAction(null);
      window.setTimeout(() => executeInviteAction(action), 0);
    }
  };

  const openLeadQualification = () => {
    const vertical = getActiveVertical();
    setQualificationVertical(vertical);
    setShowLeadForm(true);
    track('mobivolt_guided_qualification_opened', {
      vertical,
      session_id: session?.id
    });
  };

  // Dispara mobivolt_company_card_viewed ao carregar as recomendações
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.role === 'assistant' && lastMsg.metadata?.type === 'company_recommendations') {
      const companies = lastMsg.metadata.companies || [];
      if (companies.length > 0) {
        track('mobivolt_company_card_viewed', {
          session_id: lastMsg.id,
          companies_count: companies.length,
          company_ids: (companies as Array<{ id?: unknown }>).map((company) => company.id)
        });
      }
    }
  }, [messages]);

  // Ao clicar no card para ver o perfil
  const handleCompanyClick = (companyId: number, type: 'profile' | 'whatsapp') => {
    setClickedCompanyId(companyId);

    if (type === 'profile') {
      track('mobivolt_company_profile_clicked', {
        session_id: messages[0]?.id,
        company_id: companyId
      });
    } else if (type === 'whatsapp') {
      track('mobivolt_whatsapp_clicked', {
        session_id: messages[0]?.id,
        company_id: companyId
      });
    }
  };

  // Ao clicar no botão "Quero orçamento" de algum card
  const handleRequestQuote = (companyId: number) => {
    setSelectedCompanyForQuote(companyId);
    openLeadQualification();

    try {
      track('mobivolt_quote_request_clicked', {
        session_id: messages[0]?.id,
        company_id: companyId
      });

      track('mobivolt_lead_optin_started', {
        session_id: messages[0]?.id,
        company_id: companyId
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Ações de comparação agora vêm do estado global useComparison
  const handleAddToComparison = (company: Parameters<typeof addToComparison>[0]) => {
    addToComparison(company);
    try {
      track('mobivolt_compare_clicked', {
        session_id: messages[0]?.id,
        company_id: company.id,
        is_comparing: true,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveFromComparison = (companyId: number) => {
    removeFromComparison(companyId);
    try {
      track('mobivolt_compare_clicked', {
        session_id: messages[0]?.id,
        company_id: companyId,
        is_comparing: false,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleQualificationSubmit = async (submission: ChatLeadQualificationSubmission): Promise<boolean> => {
    const { recommendationQuery, ...leadData } = submission;

    // Compila os metadados de RAG, cliques e LGPD
    const allRecommendedCompanyIds = messages
      .flatMap((message) =>
        ((message.metadata?.companies || []) as Array<{ id?: unknown }>).map((company) => company.id)
      )
      .filter((id): id is number => typeof id === 'number');

    const enrichedMetadata = {
      recommended_company_ids: allRecommendedCompanyIds,
      clicked_company_id: clickedCompanyId,
      quote_requested_company_id: selectedCompanyForQuote,
      comparison_company_ids: comparedCompanyIds,
      lgpd_consent_version: 'v1',
      lgpd_consent_text: 'Aceito compartilhar meus dados conforme a LGPD para me conectar com as melhores ofertas.',
      ...submission.metadata
    };

    const success = await submitLead({
      ...leadData,
      consent_given: true,
      metadata: enrichedMetadata
    });

    if (success) {
      setShowLeadForm(false);
      setSubmittedLead(submission);
      track('mobivolt_lead_optin_completed', {
        session_id: messages[0]?.id,
        quote_requested_company_id: selectedCompanyForQuote,
        vertical: submission.vertical,
        intent: submission.intent,
        city: submission.city,
        state: submission.state
      });
      await sendMessage(recommendationQuery);
    }
    
    return success;
  };

  const initialQuickReplies = [
    'Quero energia solar',
    'Quero orçamento',
    'Tenho uma proposta',
    'Mobilidade elétrica'
  ];

  const inviteActions: ChatInviteAction[] = [
    {
      label: 'Ver avaliações',
      kind: 'message',
      message: 'Quero ver avaliações de empresas bem avaliadas.',
      icon3d: '/3d-refined/I03_selos-verdes-e-certificacoes-256.webp'
    },
    {
      label: 'Comparar empresas',
      kind: 'message',
      message: 'Quero comparar empresas para escolher com mais segurança.',
      icon3d: '/3d-refined/H04_tendencias-de-mercado-256.webp'
    },
    {
      label: 'Pedir orçamento',
      kind: 'qualification',
      vertical: 'solar',
      icon3d: '/3d-refined/A06_financiamento-de-energia-solar-256.webp'
    }
  ];

  const discoveryActions: ChatInviteAction[] = [
    {
      label: 'Energia Solar',
      kind: 'qualification',
      vertical: 'solar',
      icon3d: '/3d-refined/A10_paineis-solares-256.webp'
    },
    {
      label: 'Mobilidade Elétrica',
      kind: 'qualification',
      vertical: 'electric_mobility',
      icon3d: '/3d-refined/D06_veiculos-eletricos-256.webp'
    },
    {
      label: 'Ver avaliações',
      kind: 'message',
      message: 'Quero ver avaliações de empresas bem avaliadas.',
      icon3d: '/3d-refined/I03_selos-verdes-e-certificacoes-256.webp'
    },
    {
      label: 'Comparar empresas',
      kind: 'message',
      message: 'Quero comparar empresas para escolher com mais segurança.',
      icon3d: '/3d-refined/H04_tendencias-de-mercado-256.webp'
    },
    {
      label: 'Quero orçamento',
      kind: 'qualification',
      vertical: 'solar',
      icon3d: '/3d-refined/A06_financiamento-de-energia-solar-256.webp'
    },
    {
      label: 'Explicar o que preciso',
      kind: 'message',
      message: 'Quero explicar brevemente o que preciso.',
      icon3d: '/3d-refined/F04_simulacao-e-projeto-solar-256.webp'
    }
  ];

  return (
    <div
      data-chat-widget
      className={cn(
        "fixed font-sans flex flex-col items-end pointer-events-none",
        WIDGET_POSITION_CLASSES.mobivolt,
        isOpen ? 'z-[9010]' : 'z-[9000]'
      )}
    >
      {isOpen && !isBlocked && (
        <div className={cn(
          'pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xl transition-all duration-300 animate-in slide-in-from-bottom-5 dark:border-zinc-800 dark:bg-zinc-900 w-[calc(100dvw-24px)] max-w-[340px] h-[56dvh] min-h-[420px] max-h-[520px] sm:w-[420px] sm:h-[650px] sm:max-h-[700px] sm:max-w-none mb-0 sm:mb-4',
          isPwa || isMobile ? 'fixed bottom-[calc(4.5rem+var(--safe-area-inset-bottom))] left-1/2 h-[min(78dvh,620px)] max-h-[620px] min-h-[min(420px,calc(100dvh-7rem))] w-[calc(100dvw-24px)] max-w-[420px] -translate-x-1/2 rounded-2xl pb-0' : ''
        )}>
          {/* Header */}
          <div className="bg-blue-600 dark:bg-blue-700 text-white h-[76px] sm:h-[80px] flex items-center justify-between px-4 py-2 shadow-md">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-white border border-white/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/chat-widget-avalia-solar.png"
                    alt="Avalia Solar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-zinc-900 rounded-full" aria-hidden="true"></span>
              </div>
              <div>
                <h3 className="font-semibold text-sm tracking-wide text-white">MobiVolt AI</h3>
                <span className="text-xs text-white/90 truncate max-[360px]:hidden">Online • Assistente Avalia Solar</span>
                <span className="text-xs text-white/90 truncate hidden max-[360px]:inline">Assistente Avalia Solar</span>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Deseja iniciar uma nova conversa e limpar o histórico atual?')) {
                      setWizardAnswers({});
                      setActiveWizard(null);
                      setShowDiscoveryMenu(false);
                      setShowReengagementPrompt(false);
                      setReengagementVariant(null);
                      clearSession();
                    }
                  }}
                  className="text-white/80 hover:text-white transition-colors p-0 h-8 w-8 flex items-center justify-center hover:bg-white/15 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label="Nova conversa"
                  title="Nova conversa"
                >
                  <RotateCcw className="w-4 h-4 text-white" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white transition-colors p-0 h-8 w-8 flex items-center justify-center hover:bg-white/15 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Minimizar chat"
                title="Minimizar"
              >
                <Minimize2 className="w-4 h-4 text-white stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white transition-colors p-0 h-8 w-8 flex items-center justify-center hover:bg-white/15 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Fechar chat"
                title="Fechar"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex flex-col flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-50 dark:bg-zinc-950">
            {messages.length === 0 && !isLoading && !hasAcceptedTerms && (
              <div className="flex flex-col items-center justify-center h-full space-y-5 py-10 px-6 text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-16 h-16 bg-brand-blue/10 rounded-full flex items-center justify-center mb-1 border-2 border-brand-blue/20">
                   <svg className="w-8 h-8 text-brand-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                   </svg>
                </div>
                <div className="space-y-2">
                  <h3 className="font-bold text-zinc-900 dark:text-white text-base">Termos e Privacidade</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Para iniciar sua consultoria com o MobiVolt AI, ao clicar em <span className="font-bold text-zinc-900 dark:text-zinc-100">&quot;Aceitar&quot;</span>, você confirma que leu e concorda com nossos termos e condições de uso de dados.
                  </p>
                </div>

                <div className="flex flex-col w-full space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={handleAcceptTerms}
                    className="w-full bg-brand-blue hover:bg-brand-blue-dark text-white font-bold py-3 rounded-xl shadow-lg shadow-brand-blue/20 transition-all active:scale-95"
                  >
                    Aceitar
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="w-full bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 font-medium py-2 rounded-xl text-xs transition-all"
                  >
                    Recusar
                  </button>
                </div>

                <a href="/termos" target="_blank" className="text-[10px] text-brand-blue hover:underline">
                  Ver documento completo
                </a>
              </div>
            )}

            {messages.length === 0 && !isLoading && hasAcceptedTerms && !showDiscoveryMenu && !activeWizard && (
              <div className="flex flex-col items-center justify-center min-h-full space-y-4 py-8 px-5 text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="w-16 h-16 bg-brand-blue/10 rounded-full overflow-hidden flex items-center justify-center mb-2 border-2 border-brand-blue/20">
                   {/* eslint-disable-next-line @next/next/no-img-element */}
                   <img
                    src="/assets/chat-widget-avalia-solar.png"
                    alt="Avalia Solar"
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-zinc-900 dark:text-white text-base md:text-lg">MobiVolt AI</h3>
                  <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Compare empresas, veja avaliações e peça orçamento com segurança.
                  </p>
                  <p className="text-[10px] md:text-xs font-bold uppercase tracking-[0.18em] text-brand-blue pt-2">O que você procura?</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 w-full mt-2">
                  {discoveryActions.map((action) => (
                    <button
                      type="button"
                      key={action.label}
                      onClick={() => executeInviteAction(action)}
                      className="w-full bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-100 font-bold py-2.5 md:py-3 px-3 md:px-3.5 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-between group text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {action.icon3d && (
                          <div className="w-7 h-7 md:w-8 md:h-8 flex-shrink-0 flex items-center justify-center">
                            <Image
                              src={action.icon3d}
                              alt=""
                              width={32}
                              height={32}
                              className="w-full h-full object-contain drop-shadow-sm transition-transform group-hover:scale-110 duration-200"
                            />
                          </div>
                        )}
                        <span className="block text-xs md:text-sm font-semibold truncate leading-tight">
                          {action.label}
                        </span>
                      </div>
                      <svg className="w-4 h-4 text-brand-blue opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>

                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 pt-2">
                  Consultoria especializada 100% gratuita.
                </p>
              </div>
            )}

            {/* Menu Discovery - Fase 4A */}
            {messages.length === 0 && !isLoading && hasAcceptedTerms && showDiscoveryMenu && (
              <div className="p-4">
                <MobiVoltDiscoveryMenu onActionSelect={handleDiscoveryActionSelect} />
              </div>
            )}

            {/* Wizard Solar - Fase 4A */}
            {activeWizard === 'solar' && (
              <div className="p-4">
                <MobiVoltSolarWizard
                  onComplete={handleSolarWizardComplete}
                  onBack={() => {
                    setActiveWizard(null);
                    setShowDiscoveryMenu(true);
                  }}
                />
              </div>
            )}

            {/* Wizard EV - Fase 4A */}
            {activeWizard === 'ev' && (
              <div className="p-4">
                <MobiVoltEvWizard
                  onComplete={handleEvWizardComplete}
                  onBack={() => {
                    setActiveWizard(null);
                    setShowDiscoveryMenu(true);
                  }}
                />
              </div>
            )}

            {/* Prompt de Reengajamento - Fase 4A */}
            {showReengagementPrompt && (
              <div className="border-t border-zinc-200 dark:border-zinc-800">
                <MobiVoltReengagementPrompt
                  isVisible={showReengagementPrompt}
                  variant={reengagementVariant || 'idle_30s'}
                  onContinue={() => setShowReengagementPrompt(false)}
                  onMinimize={() => setIsOpen(false)}
                  onClose={() => {
                    setIsOpen(false);
                    setShowReengagementPrompt(false);
                  }}
                  onReset={handleResetSession}
                />
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} items-start space-x-2 ${hasLeadCaptured && messages.indexOf(msg) === latestRecommendationIndex ? 'order-2' : ''}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-amber-200 dark:border-zinc-700/80 mt-1 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/assets/chat-widget-avalia-solar.png"
                      alt="Avalia Solar"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} space-y-1 w-full max-w-[85%]`}>
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm w-full ${
                      msg.role === 'user'
                        ? 'bg-brand-blue text-white rounded-tr-none'
                        : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-zinc-200/50 dark:border-zinc-700 rounded-tl-none'
                    }`}
                  >
                    <div className="max-h-64 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-600">
                      {msg.role === 'assistant' ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>

                    {/* Renderiza Cards de Empresas recomendadas pelo MobiVolt AI */}
                    {MOBIVOLT_COMPANY_CARDS_ENABLED && msg.role === 'assistant' && msg.metadata?.type === 'company_recommendations' && (
                      <ChatCompanyRecommendations
                        metadata={msg.metadata}
                        comparisonList={comparisonList}
                        onCompanyClick={handleCompanyClick}
                        onRequestQuote={handleRequestQuote}
                        onAddToComparison={handleAddToComparison}
                        onRemoveFromComparison={handleRemoveFromComparison}
                        maxComparison={maxComparison}
                        onRequestPersonalizedSearch={() => {
                          setSelectedCompanyForQuote(null);
                          openLeadQualification();
                        }}
                      />
                    )}
                  </div>

                  {/* Feedback Option for AI replies */}
                  {msg.role === 'assistant' && msg.id && (
                    <div className="flex items-center space-x-2 px-1 text-xs text-zinc-400 dark:text-zinc-500">
                      <span>Esta resposta foi útil?</span>
                      <button
                        type="button"
                        onClick={() => sendFeedback(msg.id, 1)}
                        className={`hover:text-brand-blue transition-colors ${msg.feedback === 1 ? 'text-brand-blue font-bold' : ''}`}
                        aria-label="Útil"
                      >
                        👍
                      </button>
                      <button
                        type="button"
                        onClick={() => sendFeedback(msg.id, -1)}
                        className={`hover:text-red-500 transition-colors ${msg.feedback === -1 ? 'text-red-500 font-bold' : ''}`}
                        aria-label="Não útil"
                      >
                        👎
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Typing Indicator & Skeleton Cards Loader */}
            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex justify-start items-start space-x-2">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-amber-200 dark:border-zinc-700/80 mt-1 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/chat-widget-avalia-solar.png"
                    alt="Avalia Solar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-col space-y-3 w-full max-w-[280px]">
                  {/* Pontinhos Animados */}
                  <div className="flex items-center space-x-2 bg-white dark:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-700 rounded-2xl rounded-tl-none px-4 py-3 max-w-[80px] shadow-sm">
                    <span className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  </div>

                  {/* Skeleton Pulsante de Busca Comercial do Matcher */}
                  <div className="p-3.5 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200/60 dark:border-zinc-800 shadow-sm space-y-3 animate-pulse">
                    <div className="flex space-x-3">
                      <div className="w-12 h-12 rounded-lg bg-zinc-200 dark:bg-zinc-850 flex-shrink-0"></div>
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-3.5 bg-zinc-200 dark:bg-zinc-850 rounded w-3/4"></div>
                        <div className="h-2.5 bg-zinc-200 dark:bg-zinc-850 rounded w-1/2"></div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="h-2 bg-zinc-200 dark:bg-zinc-850 rounded w-full"></div>
                      <div className="h-2 bg-zinc-200 dark:bg-zinc-850 rounded w-5/6"></div>
                    </div>
                    <div className="flex space-x-2 pt-2">
                      <div className="h-7 bg-zinc-150 dark:bg-zinc-850 rounded flex-1"></div>
                      <div className="h-7 bg-zinc-150 dark:bg-zinc-850 rounded flex-1"></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Replies */}
            {messages.length === 1 && !isLoading && (
              <div className="flex flex-wrap gap-2 pt-2">
                {initialQuickReplies.map((reply, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => handleQuickReply(reply)}
                    className="text-xs text-left bg-brand-blue/5 dark:bg-brand-blue/10 text-brand-blue dark:text-brand-blue-light border border-brand-blue/20 dark:border-brand-blue/30 hover:bg-brand-blue/10 dark:hover:bg-brand-blue/20 rounded-full px-3.5 py-1.5 transition-all font-medium duration-200"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}

            {/* Guided lead qualification inside messages */}
            {showLeadForm && !hasLeadCaptured && (
              <ChatLeadQualificationWizard
                vertical={getActiveVertical()}
                isSubmitting={isLoading}
                onCancel={() => setShowLeadForm(false)}
                onSubmit={handleQualificationSubmit}
              />
            )}

            {/* Success State (Conversion) */}
            {hasLeadCaptured && (
              <div className="order-1 bg-white dark:bg-zinc-900 border border-emerald-500/30 rounded-2xl p-5 shadow-lg space-y-4 animate-in fade-in zoom-in-95 mt-4">
                <div className="flex flex-col items-center justify-center text-center space-y-2">
                  <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-500 mb-2">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h4 className="font-bold text-base text-zinc-800 dark:text-zinc-100">Seu interesse foi enviado com sucesso!</h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-[250px]">
                    As melhores empresas vão entrar em contato com você em breve.
                  </p>
                </div>

                <div className="bg-zinc-50 dark:bg-zinc-950 rounded-xl p-3 space-y-2 text-xs border border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-start space-x-2">
                    <span className="text-zinc-400 mt-0.5">📍</span>
                    <div>
                      <span className="block text-zinc-500 dark:text-zinc-400 text-[10px]">Cidade</span>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">{submittedLead?.city} - {submittedLead?.state}</span>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-zinc-400 mt-0.5">{submittedLead?.vertical === 'electric_mobility' ? '⚡' : '☀️'}</span>
                    <div>
                      <span className="block text-zinc-500 dark:text-zinc-400 text-[10px]">Interesse</span>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {submittedLead?.vertical === 'electric_mobility' ? 'Mobilidade elétrica' : 'Energia solar'}
                      </span>
                    </div>
                  </div>
                  {comparisonCount > 0 && (
                    <div className="flex items-start space-x-2">
                      <span className="text-zinc-400 mt-0.5">🏢</span>
                      <div>
                        <span className="block text-zinc-500 dark:text-zinc-400 text-[10px]">Empresas selecionadas</span>
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">{comparisonCount} empresa(s) selecionada(s)</span>
                      </div>
                    </div>
                  )}
                  <div className="flex items-start space-x-2">
                    <span className="text-zinc-400 mt-0.5">⏱️</span>
                    <div>
                      <span className="block text-zinc-500 dark:text-zinc-400 text-[10px]">Próxima ação</span>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">Empresas entrarão em contato pelo WhatsApp</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  {allCompanies.length > 0 && (
                    <a
                      href={`/companies?city=${encodeURIComponent(submittedLead?.city || '')}&state=${encodeURIComponent(submittedLead?.state || '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center bg-brand-blue hover:bg-brand-blue-dark text-white font-bold py-2.5 rounded-lg text-sm shadow-md transition-colors"
                    >
                      Ler reviews das empresas recomendadas
                    </a>
                  )}
                  <a
                    href="https://wa.me/5511999999999?text=Olá,%20acabei%20de%20enviar%20meus%20dados%20pelo%20MobiVolt%20AI%20e%20gostaria%20de%20falar%20com%20um%20especialista!"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center space-x-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 rounded-lg text-sm shadow-md transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
                    </svg>
                    <span>Falar no WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setHasLeadCaptured(false);
                      sendMessage("Gostaria de receber mais opções de empresas.");
                    }}
                    className="w-full border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-bold py-2 rounded-lg text-xs transition-colors"
                  >
                    Receber mais opções
                  </button>

                  <button
                    type="button"
                    className="w-full text-brand-blue hover:underline font-medium py-1.5 text-xs transition-colors"
                  >
                    Salvar comparação
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
            {agentTyping && (
              <p className="px-1 text-xs text-zinc-500" role="status">
                Atendente digitando…
              </p>
            )}
          </div>

            {/* Input Area */}
          <form onSubmit={handleSend} className="p-3 border-t border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center space-x-2">
            <input
              type="text"
              value={input}
              disabled={isLoading || showLeadForm}
              onChange={(e) => {
                setInput(e.target.value);
                setTyping(e.target.value.length > 0);
              }}
              onBlur={() => setTyping(false)}
              placeholder={showLeadForm ? "Preencha o formulário acima..." : "Escreva sua mensagem..."}
              aria-label="Mensagem para o assistente"
              className="flex-1 px-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-brand-blue/50 disabled:opacity-50"
            />
            {isLoading && (
              <button
                type="button"
                onClick={stopGeneration}
                className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                aria-label="Parar resposta"
              >
                Parar
              </button>
            )}
            <button
              type="submit"
              disabled={!input.trim() || isLoading || showLeadForm}
              className="bg-brand-blue hover:bg-brand-blue-dark text-white rounded-xl p-2 transition-colors disabled:opacity-50 shadow-md shadow-brand-blue/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
              aria-label="Enviar mensagem"
            >
              <svg className="w-5 h-5 transform rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>

          </div>
      )}

      {!assistantSlot && !isOpen && canShowInvite && showInviteBubble && (
        <div className="pointer-events-auto w-[calc(100vw-32px)] sm:w-[360px] max-w-[360px] rounded-2xl border border-[#64748B] bg-[#172033] p-5 shadow-2xl shadow-slate-950/40 animate-in fade-in slide-in-from-bottom-3 duration-300 sm:mb-3 sm:block">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {/* Speech bubble avatar icon on the left */}
              <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-[#222D42] overflow-hidden border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/chat-widget-avalia-solar.png"
                  alt="Avalia Solar"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-white leading-tight">Olá! Precisa de ajuda?</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                  Posso ajudar você a encontrar empresas de energia solar ou mobilidade elétrica, comparar avaliações e pedir orçamento com segurança.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissInviteBubble}
              className="rounded-full p-1 text-[#CBD5E1] transition-colors hover:bg-[#222D42] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              aria-label="Fechar convite do chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid gap-2">
            {inviteActions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => handleInviteAction(action)}
                className="w-full flex items-center justify-between rounded-xl border border-[#64748B] bg-[#222D42] p-3.5 text-left transition-all duration-200 hover:bg-[#2d3c56] hover:border-[#3B82F6] hover:shadow-lg hover:shadow-blue-500/5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#172033]"
              >
                <div className="flex items-center gap-3">
                  {action.icon3d ? (
                    <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center">
                      <Image
                        src={action.icon3d}
                        alt=""
                        width={20}
                        height={20}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <>
                      {action.label === 'Ver avaliações' && (
                        <Star className="w-5 h-5 text-[#3B82F6] fill-[#3B82F6]" />
                      )}
                      {action.label === 'Comparar empresas' && (
                        <Search className="w-5 h-5 text-[#3B82F6]" />
                      )}
                      {action.label === 'Pedir orçamento' && (
                        <FileText className="w-5 h-5 text-[#3B82F6]" />
                      )}
                    </>
                  )}
                  <span className="text-sm font-semibold text-white">
                    {action.label}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#CBD5E1]" />
              </button>
            ))}
          </div>
        </div>
      )}

      {!assistantSlot && !isOpen && !isBlocked && (
        <button
          onClick={handleToggle}
          className="group pointer-events-auto relative flex h-12 w-12 sm:h-13 sm:w-13 items-center justify-center rounded-full p-0 shadow-lg shadow-blue-500/25 ring-2 ring-blue-500/30 transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 bg-[#0048BD]"
          aria-label="Abrir assistente de IA (inteligência artificial)"
          aria-expanded={false}
          aria-haspopup="dialog"
        >
          {/* Notification Pulsing Badge */}
          <span className="absolute -right-1 -top-1 z-10 rounded-full border-2 border-white bg-blue-600 px-1.5 py-0.2 text-[8px] font-black text-white dark:border-zinc-900" aria-hidden="true">
            IA
          </span>

          {/* Avatar Image as launcher icon */}
          <span className="flex h-full w-full overflow-hidden rounded-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/chat-widget-avalia-solar.png"
              alt="Avalia Solar"
              className="h-full w-full rounded-full object-cover"
            />
          </span>
        </button>
      )}
      {assistantSlot && !isBlocked && createPortal(
        <button type="button" onClick={handleToggle} aria-label="MobiVolt AI" aria-expanded={isOpen} aria-haspopup="dialog"
          data-testid="category-assistant-launcher" className="flex h-full min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
          <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#0048BD]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/chat-widget-avalia-solar.png" alt="" className="h-full w-full object-cover"/>
          </span>
          <span className="text-[10px] font-semibold leading-none text-blue-700">IA</span>
        </button>, assistantSlot
      )}
    </div>
  );
}
