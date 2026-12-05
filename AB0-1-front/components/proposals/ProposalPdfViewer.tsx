'use client';

import { useState } from 'react';
import { ArrowLeft, Download, ExternalLink, FileText, Share2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export type ProposalPdfSource = { filename: string; previewUrl: string; downloadUrl: string; proposalPath?: string };

/** Share only a same-origin workspace route, not a private document URL. */
export function resolveProposalShareUrl(path: string | undefined, origin: string): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null;
  try {
    const url = new URL(path, origin);
    if (url.origin !== origin || !['/dashboard/proposals', '/review-dashboard/proposals'].includes(url.pathname)) return null;
    const id = url.searchParams.get(url.pathname === '/dashboard/proposals' ? 'id' : 'proposal');
    if (!id || !Array.from(id).every(char => char >= '0' && char <= '9')) return null;
    // Keep only supported identifiers, dropping any token or arbitrary query value.
    const result = new URL(url.pathname, origin);
    result.searchParams.set(url.pathname === '/dashboard/proposals' ? 'id' : 'proposal', id);
    const company = url.searchParams.get('company_id');
    if (url.pathname === '/dashboard/proposals' && company && Array.from(company).every(char => char >= '0' && char <= '9')) result.searchParams.set('company_id', company);
    return result.href;
  } catch { return null; }
}

/** URLs must originate from the authenticated proposal document API. No public links or cached blobs. */
export function ProposalPdfFrame({ source }: { source: ProposalPdfSource }) {
  const [failed, setFailed] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const shareProposal = async () => {
    const url = resolveProposalShareUrl(source.proposalPath, window.location.origin);
    if (!url) return;
    // Share the authenticated workspace route, never the document/blob URL.
    try {
      if (navigator.share) await navigator.share({ title: 'Proposta Avalia Solar', url });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); setShareStatus('Link de acesso copiado. O destinatário precisa ter permissão.'); }
      else setShareStatus('Compartilhamento indisponível neste navegador.');
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setShareStatus('Não foi possível compartilhar o link.'); }
  };
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/30" data-testid="proposal-pdf-frame">
      <div className="flex min-w-0 flex-wrap items-center gap-1 border-b border-border bg-background px-3 py-1">
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1 break-all text-xs font-medium">{source.filename}</span>
        <a href={source.downloadUrl} className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring" aria-label="Baixar PDF"><Download className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Baixar</span></a>
        {source.proposalPath && <button type="button" onClick={() => void shareProposal()} className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring" aria-label="Compartilhar link da proposta"><Share2 className="h-4 w-4" aria-hidden="true" /></button>}
        <a href={source.previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring" aria-label="Abrir PDF no navegador"><ExternalLink className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Abrir</span></a>
      </div>
      {shareStatus && <p className="px-3 py-1 text-xs text-muted-foreground" role="status">{shareStatus}</p>}
      <p className="px-3 py-1 text-xs text-muted-foreground" role="status">{failed ? 'Não foi possível exibir o PDF aqui. Use Abrir ou Baixar.' : 'Se o PDF não aparecer ou o leitor não exibir todas as páginas, use Abrir ou Baixar.'}</p>
      {!failed && <iframe key={source.previewUrl} src={source.previewUrl} title={'PDF: ' + source.filename} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="min-h-0 w-full flex-1 border-0 bg-white" />}
    </div>
  );
}

export function ProposalPdfViewer({ source, onClose }: { source: ProposalPdfSource | null; onClose: () => void }) {
  return (
    <Dialog open={!!source} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent hideCloseButton fallbackTitle={null} className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] motion-reduce:animate-none sm:h-[94dvh] sm:max-w-5xl sm:rounded-xl">
        <header className="flex shrink-0 items-center gap-2 border-b border-border px-2 py-1">
          <button type="button" onClick={onClose} className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label="Voltar da visualização PDF"><ArrowLeft className="h-5 w-5" aria-hidden="true" /></button>
          <div className="min-w-0 flex-1"><DialogTitle className="text-base font-semibold">Documento da proposta</DialogTitle><DialogDescription className="truncate text-xs">{source?.filename}</DialogDescription></div>
        </header>
        {source && <ProposalPdfFrame key={source.previewUrl} source={source} />}
      </DialogContent>
    </Dialog>
  );
}
