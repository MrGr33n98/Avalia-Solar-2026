import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { LocaleProvider, useLocale } from '@/components/i18n/LocaleProvider';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { LOCALE_STORAGE_KEY } from '@/lib/i18n/navigation';
import { isCanonicalBrazilianPublicPath } from '@/lib/i18n/routes';

let mockPathname = '/products';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

function Probe() {
  const { locale } = useLocale();
  const catalogLabels = useCatalogUi();
  return (
    <div>
      <span data-testid="resolved-locale">{locale}</span>
      <span data-testid="catalog-error-label">{catalogLabels.loadError}</span>
    </div>
  );
}

describe('Canonical Locale SEO Policy (RCA-04 / GAP-03)', () => {
  const originalNavPreview = process.env.NEXT_PUBLIC_I18N_NAV_PREVIEW;
  const originalContentPreview = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW;
  const originalLanguages = navigator.languages;
  const originalLanguage = navigator.language;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_I18N_NAV_PREVIEW = 'true';
    process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW = 'true';
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    Object.defineProperty(window.navigator, 'languages', {
      configurable: true,
      value: ['en-US', 'en'],
    });
    Object.defineProperty(window.navigator, 'language', {
      configurable: true,
      value: 'en-US',
    });
  });

  afterAll(() => {
    process.env.NEXT_PUBLIC_I18N_NAV_PREVIEW = originalNavPreview;
    process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW = originalContentPreview;
    Object.defineProperty(window.navigator, 'languages', {
      configurable: true,
      value: originalLanguages,
    });
    Object.defineProperty(window.navigator, 'language', {
      configurable: true,
      value: originalLanguage,
    });
  });

  it('classifica corretamente rotas públicas canônicas brasileiras vs internacionais e privadas', () => {
    expect(isCanonicalBrazilianPublicPath('/')).toBe(true);
    expect(isCanonicalBrazilianPublicPath('/products')).toBe(true);
    expect(isCanonicalBrazilianPublicPath('/about')).toBe(true);
    expect(isCanonicalBrazilianPublicPath('/companies/weg')).toBe(true);
    expect(isCanonicalBrazilianPublicPath('/en/products')).toBe(false);
    expect(isCanonicalBrazilianPublicPath('/es/companies')).toBe(false);
    expect(isCanonicalBrazilianPublicPath('/dashboard')).toBe(false);
    expect(isCanonicalBrazilianPublicPath('/dashboard/products')).toBe(false);
    expect(isCanonicalBrazilianPublicPath('/profile')).toBe(false);
  });

  it('mantém pt-BR em /products mesmo quando Googlebot/navegador está em en-US e localStorage tem en', async () => {
    mockPathname = '/products';
    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('resolved-locale')).toHaveTextContent('pt-BR');
    });
    expect(screen.getByTestId('catalog-error-label')).toHaveTextContent('Erro ao carregar produtos');
    expect(screen.getByTestId('catalog-error-label')).not.toHaveTextContent('Error loading products');
  });

  it('mantém pt-BR em /about mesmo com navegador em inglês', async () => {
    mockPathname = '/about';
    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('resolved-locale')).toHaveTextContent('pt-BR');
    });
  });

  it('usa o idioma da rota em URLs internacionais explícitas (/en/products)', async () => {
    mockPathname = '/en/products';
    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('resolved-locale')).toHaveTextContent('en');
    });
    expect(screen.getByTestId('catalog-error-label')).toHaveTextContent('Error loading products');
  });

  it('preserva a preferência de idioma armazenada em áreas privadas (/dashboard)', async () => {
    mockPathname = '/dashboard';
    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('resolved-locale')).toHaveTextContent('en');
    });
  });
});

