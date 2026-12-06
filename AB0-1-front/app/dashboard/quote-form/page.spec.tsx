import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import QuoteFormStudioPage from './page';

const mockStudio = jest.fn();
const mockSave = jest.fn();
const mockPublish = jest.fn();
let mockCompanyId = 9001;

jest.mock('@/lib/api/quoteForm', () => ({
  quoteFormApi: {
    studio: (...args: unknown[]) => mockStudio(...args),
    save: (...args: unknown[]) => mockSave(...args),
    publish: (...args: unknown[]) => mockPublish(...args),
  },
}));
jest.mock('@/context/CompanyContext', () => ({useCompanyContext: () => ({activeCompany: {id: mockCompanyId}})}));
jest.mock('@/contexts/AuthContext', () => ({useAuth: () => ({user: {company_id: mockCompanyId}})}));
jest.mock('@/components/i18n/useCompanyDashboardCopy', () => ({useCompanyDashboardCopy: () => ({t: (value: string) => value})}));
jest.mock('../components/RoleBasedDashboardLayout', () => ({__esModule: true, default: ({children}: {children: React.ReactNode}) => <main>{children}</main>}));

const data = (id: number, label: string, canEdit = true) => ({
  company: {id, name: 'Fixture company'},
  entitlement: {can_customize: true, can_publish: true},
  permissions: {can_view: true, can_edit: canEdit, can_publish: canEdit},
  draft: {steps: [{id: 'contact', title: label, fields: []}], ui_config: {}, thank_you_config: {title: 'Obrigado', message: 'Recebido'}},
});

describe('Quote form — tenant, draft and truthful analytics', () => {
  beforeEach(() => {
    mockCompanyId = 9001;
    mockStudio.mockReset().mockImplementation((id: number) => Promise.resolve(data(id, 'Empresa A')));
    mockSave.mockReset().mockResolvedValue({});
    mockPublish.mockReset().mockResolvedValue({});
  });

  it('fails closed when permissions are not confirmed', async () => {
    mockStudio.mockResolvedValue(data(9001, 'Somente leitura', false));
    render(<QuoteFormStudioPage />);
    expect(await screen.findByDisplayValue('Somente leitura')).toBeDisabled();
    expect(screen.getByRole('button', {name: 'Publicar'})).toBeDisabled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('does not show demo numbers as measured analytics', async () => {
    render(<QuoteFormStudioPage />);
    await screen.findByDisplayValue('Empresa A');
    fireEvent.click(screen.getByRole('button', {name: 'Métricas'}));
    expect(screen.getByText('Métricas indisponíveis')).toBeInTheDocument();
    expect(screen.queryByText('342')).not.toBeInTheDocument();
    expect(screen.queryByText('38%')).not.toBeInTheDocument();
  });

  it('saves the latest pending draft before publication', async () => {
    render(<QuoteFormStudioPage />);
    const field = await screen.findByDisplayValue('Empresa A');
    fireEvent.change(field, {target: {value: 'Título atualizado'}});
    fireEvent.click(screen.getByRole('button', {name: 'Publicar'}));
    await waitFor(() => expect(mockPublish).toHaveBeenCalledWith(9001));
    expect(mockSave).toHaveBeenCalledWith(9001, expect.objectContaining({steps: [expect.objectContaining({title: 'Título atualizado'})]}));
    expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan(mockPublish.mock.invocationCallOrder[0]);
  });

  it('does not render a late draft belonging to another company', async () => {
    let resolveA!: (value: ReturnType<typeof data>) => void;
    mockStudio.mockImplementation((id: number) => id === 9001 ? new Promise(resolve => {resolveA = resolve;}) : Promise.resolve(data(id, 'Empresa B')));
    const {rerender} = render(<QuoteFormStudioPage />);
    mockCompanyId = 9002;
    rerender(<QuoteFormStudioPage />);
    await screen.findByDisplayValue('Empresa B');
    await act(async () => {resolveA(data(9001, 'Empresa A atrasada'));});
    expect(screen.queryByDisplayValue('Empresa A atrasada')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Empresa B')).toBeInTheDocument();
  });
});
