import React from 'react';
import { render, screen } from '@testing-library/react';
import { DashboardPageHeader } from './DashboardPageHeader';
import { DashboardStatusTag, resolveDashboardStatus } from './DashboardStatusTag';

describe('DashboardPageHeader', () => {
  it('renderiza trilha, título em h1, descrição e ações', () => {
    render(
      <DashboardPageHeader
        breadcrumb={['Perfil da Empresa', 'Catálogo']}
        title="Catálogo de Produtos"
        description="Organize o catálogo comercial."
        actions={<button type="button">Adicionar produto</button>}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Catálogo de Produtos' })
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Trilha de navegação' })).toBeInTheDocument();
    expect(screen.getByText('Catálogo')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Perfil da Empresa')).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Organize o catálogo comercial.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar produto' })).toBeInTheDocument();
  });

  it('omite a trilha quando não recebe itens', () => {
    render(<DashboardPageHeader title="Galeria de Mídia" />);

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('DashboardStatusTag', () => {
  it('usa rótulo em caixa de frase para status conhecidos', () => {
    render(<DashboardStatusTag status="published" />);

    expect(screen.getByText('Publicado')).toBeInTheDocument();
  });

  it('aceita rótulo e tom sobrescritos', () => {
    render(<DashboardStatusTag status="pending" label="Em análise" />);

    expect(screen.getByText('Em análise')).toBeInTheDocument();
  });

  it('cai em tom neutro e mostra o código para status desconhecido', () => {
    expect(resolveDashboardStatus('foo')).toEqual({ label: 'foo', tone: 'neutral' });
    expect(resolveDashboardStatus(null)).toEqual({ label: 'Sem status', tone: 'neutral' });
  });
});
