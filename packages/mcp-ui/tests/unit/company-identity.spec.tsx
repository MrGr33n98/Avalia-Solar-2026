import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CompanyAvatar, LogoAvatar, normalizeAvatarSize } from '../../src/design/primitives';
import { truncateWords } from '../../src/sdk/families';
import { ReputationView } from '../../src/widgets/ReputationView';
import { FIXTURE_REPUTATION_LARGE } from '../../src/fixtures/staging-fixtures';
import { GetIntegratorReputationPayloadSchema } from '../../src/contracts/schemas';
import { HostProvider } from '../../src/bridge/host-adapter';

function withHost(node: React.ReactNode) {
  return render(<HostProvider appName="company-identity-spec">{node}</HostProvider>);
}

describe('Identidade da empresa nos widgets', () => {
  it('normaliza qualquer tamanho pedido para 32, 40 ou 56 px', () => {
    expect(normalizeAvatarSize(24)).toBe(32);
    expect(normalizeAvatarSize(40)).toBe(40);
    expect(normalizeAvatarSize(44)).toBe(40);
    expect(normalizeAvatarSize(48)).toBe(56);
    expect(normalizeAvatarSize(64)).toBe(56);
    expect(normalizeAvatarSize(undefined)).toBe(40);
  });

  it('usa o mesmo avatar nos widgets v1 (LogoAvatar) e v2', () => {
    const { container } = render(
      <LogoAvatar name="Solar Alfa" logoUrl="https://cdn.avaliasolar.com.br/logo.png" size={56} />
    );
    const avatar = container.querySelector('[data-sdk-primitive="CompanyAvatar"]');
    expect(avatar?.getAttribute('data-size')).toBe('56');
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('Logotipo de Solar Alfa');
  });

  it('carrega logos de identidade imediatamente e permite lazy explícito', () => {
    const logo = 'https://cdn.avaliasolar.com.br/logo.png';
    const { container, rerender } = render(<CompanyAvatar name="Solar Alfa" logoUrl={logo} />);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'eager');
    rerender(<CompanyAvatar name="Solar Alfa" logoUrl={logo} loading="lazy" />);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  });

  it('cai nas iniciais com cor de marca quando a logo falha', () => {
    const { container } = render(
      <CompanyAvatar name="Helios Energia" logoUrl="https://cdn.avaliasolar.com.br/quebrada.png" />
    );
    fireEvent.error(container.querySelector('img')!);
    const avatar = container.querySelector('[data-sdk-primitive="CompanyAvatar"]');
    expect(avatar?.getAttribute('data-fallback')).toBe('true');
    expect(avatar?.textContent).toBe('HE');
  });

  it('encurta rótulos por palavra inteira, nunca no meio da palavra', () => {
    expect(truncateWords('Solar Alfa Engenharia e Comércio', 22)).toBe('Solar Alfa Engenharia…');
    expect(truncateWords('Helios', 22)).toBe('Helios');
  });

  it('mostra nome, logo e selo na reputação a partir do próprio payload', () => {
    const parsed = GetIntegratorReputationPayloadSchema.parse(FIXTURE_REPUTATION_LARGE);
    withHost(<ReputationView payload={parsed} />);
    const identity = screen.getByTestId('reputation-identity');
    expect(identity.textContent).toContain('Solar Staging Alfa');
    expect(identity.querySelector('[data-sdk-primitive="CompanyAvatar"]')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Solar Staging Alfa' })).toBeInTheDocument();
  });

  it('aceita payload de reputação antigo, sem identidade', () => {
    const { company: _company, ...legacyData } = FIXTURE_REPUTATION_LARGE.data;
    const parsed = GetIntegratorReputationPayloadSchema.parse({ ...FIXTURE_REPUTATION_LARGE, data: legacyData });
    withHost(<ReputationView payload={parsed} />);
    expect(screen.queryByTestId('reputation-identity')).toBeNull();
  });
});
