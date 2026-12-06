import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProposalPdfFrame, ProposalPdfViewer, resolveProposalShareUrl } from '@/components/proposals/ProposalPdfViewer';

const source = { filename: 'orçamento.pdf', previewUrl: '/api/v1/proposals/10/versions/2/documents/3/download?preview=1', downloadUrl: '/api/v1/proposals/10/versions/2/documents/3/download' };

describe('Proposal PDF viewer', () => {
  it('allows only same-origin proposal workspace links and strips arbitrary query parameters', () => {
    const origin = 'https://app.example.com';
    expect(resolveProposalShareUrl('/dashboard/proposals?id=10&company_id=2&token=secret', origin)).toBe(origin + '/dashboard/proposals?id=10&company_id=2');
    expect(resolveProposalShareUrl('/review-dashboard/proposals?proposal=10', origin)).toBe(origin + '/review-dashboard/proposals?proposal=10');
    for (const path of ['//evil.example/dashboard/proposals?id=10', 'https://evil.example/dashboard/proposals?id=10', '/api/v1/proposals/10/download', '/dashboard/proposals?id=abc', '/dashboard/proposals/10', undefined]) {
      expect(resolveProposalShareUrl(path, origin)).toBeNull();
    }
  });

  it('uses the authenticated URLs and provides fallback links without a public document URL', () => {
    render(<ProposalPdfFrame source={source} />);
    expect(screen.getByTitle('PDF: orçamento.pdf')).toHaveAttribute('src', source.previewUrl);
    expect(screen.getByRole('link', { name: 'Baixar PDF' })).toHaveAttribute('href', source.downloadUrl);
    expect(screen.getByRole('link', { name: 'Abrir PDF no navegador' })).toHaveAttribute('href', source.previewUrl);
    fireEvent.error(screen.getByTitle('PDF: orçamento.pdf'));
    expect(screen.getByRole('status')).toHaveTextContent('Não foi possível exibir');
    expect(screen.getByRole('link', { name: 'Baixar PDF' })).toBeVisible();
  });

  it('closes explicitly without navigation or publication', () => {
    const onClose = jest.fn();
    render(<ProposalPdfViewer source={source} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Documento da proposta' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar da visualização PDF' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
