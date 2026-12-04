import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent } from '@testing-library/react';
import { compareText } from '@/lib/i18n/compare-copy';
import CompareTable from '@/components/compare/CompareTable';
import { mapCompanyToCompareCompany } from '@/components/compare/mapCompanyToCompareCompany';

const comparePageSource = fs.readFileSync(
  path.join(__dirname, '../../app/compare/page.tsx'),
  'utf8'
);

describe('PWA comparison discovery layout', () => {
  it('provides two compact selection slots and focuses the search from the add action', () => {
    expect(comparePageSource).toContain('maxComparison - companies.length');
    expect(comparePageSource).toContain('grid grid-cols-2 gap-2');
    expect(comparePageSource).toContain("document.getElementById('compare-company-search')");
    expect(comparePageSource).toContain('search?.focus({ preventScroll: true })');
  });

  it('places discovery before incomplete comparisons only on mobile', () => {
    expect(comparePageSource.indexOf('<CompanySearchPanel')).toBeLessThan(
      comparePageSource.indexOf('<RecommendedCompanies')
    );
    expect(comparePageSource).toContain("companies.length < 2 ? 'order-1 md:order-2'");
    expect(comparePageSource).toContain("companies.length < 2 ? 'order-2 md:order-1'");
    expect(comparePageSource).toContain('className="hidden md:block"><EmptyComparisonState />');
    expect(comparePageSource).toContain("companies.length === 1 ? 'hidden' : 'space-y-2'");
    expect(comparePageSource).toMatch(/companies\.length < 2 && \(\s*<SelectedCompaniesPanel/);
    expect(comparePageSource).not.toContain('<BestMatchCard');
    expect(comparePageSource).not.toContain('<CompareSummary');
  });

  it('keeps clear and share together in the active comparison toolbar', () => {
    const toolbar = comparePageSource.slice(
      comparePageSource.indexOf('data-testid="compare-active-toolbar"'),
      comparePageSource.indexOf('<CompareTable')
    );
    expect(toolbar).toContain('grid-cols-[minmax(0,1fr)_auto]');
    expect(toolbar).toContain('flex shrink-0 flex-nowrap');
    expect(toolbar).not.toContain('flex-wrap');
    expect(toolbar).toContain('onClick={clearComparison}');
    expect(toolbar).toContain('onClick={handleShare}');
    expect(toolbar).toContain("aria-label={t('Limpar comparação')}");
    expect(toolbar).toContain("aria-label={t('Compartilhar comparação')}");
    expect(toolbar).toContain("t('Limpar')");
    expect(toolbar).toContain('h-11 w-11 shrink-0');
  });

  it('has compact clear labels in all supported locales', () => {
    expect(compareText('pt-BR', 'Limpar')).toBe('Limpar');
    expect(compareText('en', 'Limpar')).toBe('Clear');
    expect(compareText('es', 'Limpar')).toBe('Limpiar');
    expect(compareText('pt-PT', 'Limpar')).toBe('Limpar');
    expect(compareText('zh-CN', 'Limpar')).toBe('清空');
  });

  it('retains desktop comparison while shortening the mobile hero', () => {
    expect(comparePageSource).toContain(
      'Compare avaliações, confiança e serviços de até duas empresas.'
    );
    expect(comparePageSource).toContain(
      'Compare reputação, notas, garantias, cobertura e condições comerciais'
    );
    expect(comparePageSource).toContain('md:pb-12');
  });
});

describe('Responsive comparison criteria and data integrity', () => {
  const company = mapCompanyToCompareCompany({
    id: 321,
    name: 'Empresa de Teste',
    city: 'Florianópolis',
    state: 'SC',
    rating_avg: 0,
    rating_count: 0,
  });

  it('preserves zero reviews as a real number instead of absent data', () => {
    const { container } = render(
      <CompareTable
        companies={[company]}
        onRemove={jest.fn()}
        onQuote={jest.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Avaliação geral/i }));
    const row = screen.getByText('Total de avaliações').closest('tr');
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent('0');
    expect(screen.queryByText('Votos úteis')).not.toBeInTheDocument();

    expect(container.querySelector('colgroup')).toHaveClass('max-md:hidden');
    expect(container.querySelector('table')).toHaveClass('max-md:block');
  });

  it('reserves equal identity rows and preserves actual ratings and mobile divider', () => {
    const second = mapCompanyToCompareCompany({
      id: 322, name: 'Sol', city: 'São Paulo', state: 'SP',
      rating_avg: 4.4, rating_count: 8,
    });
    render(<CompareTable companies={[company, second]} onRemove={jest.fn()} onQuote={jest.fn()} />);
    const headers = screen.getAllByTestId('compare-company-header');
    expect(headers).toHaveLength(2);
    expect(headers[0]).toHaveClass('max-md:border-r');
    expect(headers[1]).toHaveClass('max-md:border-r-0');
    for (const row of screen.getAllByTestId('compare-company-name-row')) {
      expect(row).toHaveClass('h-8');
    }
    expect(screen.getAllByTestId('compare-company-location')).toHaveLength(2);
    const ratings = screen.getAllByTestId('compare-company-rating');
    expect(ratings[0]).toHaveTextContent('Sem avaliações');
    expect(ratings[1]).toHaveTextContent('4,4/5');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('keeps comparison sections and two value columns in the mobile grid', () => {
    const second = mapCompanyToCompareCompany({
      id: 322,
      name: 'Outra Empresa',
      city: 'São Paulo',
      state: 'SP',
      rating_avg: 4.4,
      rating_count: 8,
    });
    const { container } = render(
      <CompareTable
        companies={[company, second]}
        onRemove={jest.fn()}
        onQuote={jest.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /Avaliação geral/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    fireEvent.click(screen.getByRole('button', { name: /Avaliação geral/i }));
    expect(container.querySelector('thead tr')).toHaveClass('max-md:grid-cols-2');
    expect(
      container.querySelector('tbody[id$="comparison-group-rating"] tr')
    ).toHaveClass('max-md:grid-cols-2');
  });
});
