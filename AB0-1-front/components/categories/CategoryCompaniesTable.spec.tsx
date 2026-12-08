import { render, screen } from '@testing-library/react';
import CategoryCompaniesTable from './CategoryCompaniesTable';

jest.mock('@/components/CompanyLogo', () => ({ CompanyLogo: () => <div /> }));
jest.mock(
  '@/components/ComparisonToggleButton',
  () =>
    ({ company }: { company: { id: number } }) => (
      <button data-testid={`compare-${company.id}`}>Compare</button>
    )
);
jest.mock('@/lib/feature-access', () => ({
  canUsePaidConversion: (
    company: {
      has_paid_plan?: boolean;
      feature_access?: Record<string, { state: string; value?: boolean }>;
    },
    feature: string
  ) =>
    feature === 'quote' &&
    company.has_paid_plan === true &&
    company.feature_access?.custom_ctas?.state === 'enabled',
}));
jest.mock('@/lib/lead-engine', () => ({ openLeadModal: jest.fn() }));

const company = (id: number, paid: boolean) =>
  ({
    id,
    name: `Empresa ${id}`,
    slug: `empresa-${id}`,
    city: 'São Paulo',
    state: 'SP',
    status: 'active',
    description: '',
    website: '',
    phone: '',
    address: '',
    created_at: '',
    updated_at: '',
    has_paid_plan: paid,
    feature_access: paid ? { custom_ctas: { state: 'enabled', value: true } } : {},
  }) as any;

describe('CategoryCompaniesTable ações', () => {
  it('reserva slot comercial e mantém Compare alinhado para capabilities mistas', () => {
    render(<CategoryCompaniesTable companies={[company(1, true), company(2, false)]} />);

    expect(screen.getAllByTestId(/compare-/)).toHaveLength(4);
    expect(screen.getAllByText('Solicitar orçamento')).toHaveLength(2);
    expect(screen.getByText('Projetos')).toBeInTheDocument();
  });
});

describe('CategoryCompaniesTable — neutral discovery', () => {
  it('does not present list order as ranking in desktop or mobile', () => {
    render(<CategoryCompaniesTable companies={[company(1, false), company(2, false)]} />);
    expect(screen.queryByText(/^#(?:1|2)$/)).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: '#' })).not.toBeInTheDocument();
    expect(screen.getAllByTestId(/compare-/)).toHaveLength(4);
    expect(screen.getAllByText('Sem avaliações')).toHaveLength(2);
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Empresa 1');
    expect(cards[1]).toHaveTextContent('Empresa 2');
    for (const card of cards) {
      expect(card.querySelector('.mt-4.flex-col-reverse')).toBeNull();
    }
  });
  it('does not expose page offsets as ordinal labels with server pagination', () => {
    render(<CategoryCompaniesTable companies={[company(1, false), company(2, false)]}
      paginationMeta={{ current_page: 2, per_page: 18, total_items: 36, total_pages: 2 }} basePath="/categories/inversores-solares" />);
    expect(screen.queryByText(/^#(?:19|20)$/)).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegação da listagem' })).toBeInTheDocument();
  });
});
