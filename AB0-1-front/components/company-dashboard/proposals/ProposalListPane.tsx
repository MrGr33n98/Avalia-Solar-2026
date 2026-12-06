'use client';

import React from 'react';
import { Search, Plus, MapPin } from 'lucide-react';
import type { MarketplaceProposal } from '@/lib/api';
import {
  getStatusInfo,
  formatBrlCurrency,
  PROPOSAL_GROUPED_TABS,
  type ProposalGroupedFilter,
} from '@/lib/proposals/domain';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface ProposalListPaneProps {
  proposals: MarketplaceProposal[];
  selectedProposalId: number | null;
  onSelectProposal: (proposal: MarketplaceProposal) => void;
  groupedFilter: ProposalGroupedFilter;
  onFilterChange: (filter: ProposalGroupedFilter) => void;
  counts: Record<ProposalGroupedFilter, number>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenCreateDialog: () => void;
  hasEligibleDistributions: boolean;
  className?: string;
}

export function ProposalListPane({
  proposals,
  selectedProposalId,
  onSelectProposal,
  groupedFilter,
  onFilterChange,
  counts,
  searchQuery,
  onSearchChange,
  onOpenCreateDialog,
  hasEligibleDistributions,
  className,
}: ProposalListPaneProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col h-full rounded-xl border border-slate-200/90 bg-white overflow-hidden',
        className
      )}
    >
      {/* Top Header */}
      <div className="border-b border-slate-100 p-2.5 space-y-2 bg-slate-50/40 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
              Propostas ({counts.all})
            </h2>
          </div>

          {hasEligibleDistributions && (
            <button
              type="button"
              onClick={onOpenCreateDialog}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova</span>
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por cliente, ref ou cidade..."
            className="w-full min-h-11 rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {/* Grouped Status Tabs */}
        <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-0.5 overscroll-x-contain">
          {PROPOSAL_GROUPED_TABS.map((tab) => {
            const count = counts[tab.value] || 0;
            const isActive = groupedFilter === tab.value;

            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onFilterChange(tab.value)}
                className={cn(
                  'inline-flex min-h-12 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-medium transition-colors shrink-0',
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100/70 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs font-extrabold',
                    isActive ? 'bg-blue-700 text-white' : 'bg-slate-200/80 text-slate-600'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Proposals List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5">
        {proposals.length === 0 && counts.all === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-600 space-y-2">
            <p className="text-sm font-bold text-slate-900">Você ainda não tem propostas</p>
            {hasEligibleDistributions ? (
              <>
                <p>Há oportunidades aceitas aguardando proposta.</p>
                <button
                  type="button"
                  onClick={onOpenCreateDialog}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Criar proposta
                </button>
              </>
            ) : (
              <>
                <p>
                  Propostas nascem de oportunidades: aceite um lead recebido pela Avalia Solar e ele
                  aparecerá aqui para você montar a proposta.
                </p>
                <Link
                  href="/dashboard?tab=leads"
                  className="inline-flex min-h-9 items-center rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Ver leads recebidos
                </Link>
              </>
            )}
          </div>
        ) : proposals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            Nenhuma proposta encontrada para os filtros atuais.
          </div>
        ) : (
          proposals.map((proposal) => {
            const isSelected = selectedProposalId === proposal.id;
            const statusInfo = getStatusInfo(proposal.status);
            const lead = proposal.lead;
            const version = proposal.version;

            return (
              <div
                key={proposal.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectProposal(proposal)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProposal(proposal);
                  }
                }}
                className={cn(
                  'group relative min-w-0 cursor-pointer rounded-lg border p-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected
                    ? 'border-blue-500 bg-blue-50/25 ring-1 ring-blue-500 shadow-xs'
                    : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/40'
                )}
              >
                {/* Header row: Reference & Status */}
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="min-w-0 break-all text-[11px] font-mono font-medium text-slate-600">
                    {proposal.reference}
                  </span>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium border',
                      statusInfo.bg,
                      statusInfo.text,
                      statusInfo.border
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', statusInfo.dot)} />
                    {statusInfo.label}
                  </span>
                </div>

                {/* Lead Name */}
                <h3 className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                  {lead?.name || 'Comprador sem nome'}
                </h3>

                {/* Subtitle / Version title */}
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {version?.title || 'Proposta comercial'}
                </p>

                {/* Meta row: Location & Value */}
                <div className="mt-1.5 flex min-w-0 flex-wrap items-center justify-between gap-1 text-xs pt-1.5 border-t border-slate-100/80">
                  <div className="flex items-center gap-1 text-xs text-slate-400 truncate max-w-[140px]">
                    {lead?.city || lead?.state ? (
                      <>
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {[lead.city, lead.state].filter(Boolean).join(' - ')}
                        </span>
                      </>
                    ) : (
                      <span>Sem localização</span>
                    )}
                  </div>

                  <span className="font-semibold text-slate-900 text-sm tabular-nums">
                    {proposal.total_cents ? formatBrlCurrency(proposal.total_cents) : 'A calcular'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
