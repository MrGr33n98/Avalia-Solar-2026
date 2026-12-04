import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { catalogUi } from '@/lib/i18n/catalog-ui';
import { ProductCategoryCard } from './ProductCategoryCard';
import type { ResolvedQuickProductCategory } from '@/lib/products/quick-product-categories';

jest.mock('@/components/i18n/useCatalogUi');

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({
    alt = '',
    unoptimized: _unoptimized,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} {...props} />
  ),
}));

const base: ResolvedQuickProductCategory = {
  key: 'inversores',
  label: 'Inversores',
  name: 'Inversores',
  imageSrc: '/3d-refined/A08_inversores-256.webp',
  categoryId: 17,
  count: 1,
};

describe('ProductCategoryCard', () => {
  beforeEach(() => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi('pt-BR', true));
  });
  it('mostra singular, estado ativo e executa seleção', () => {
    const onSelect = jest.fn();
    render(<ProductCategoryCard category={base} selected onSelect={onSelect} />);
    const button = screen.getByRole('button', { name: 'Inversores: 1 produto' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith(base);
  });

  it('mostra plural para zero produtos sem desabilitar a categoria válida', () => {
    render(
      <ProductCategoryCard
        category={{ ...base, count: 0 }}
        selected={false}
        onSelect={jest.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'Inversores: 0 produtos' })).toBeEnabled();
  });

  it('desabilita a categoria sem ID e não inventa zero produtos', () => {
    const onSelect = jest.fn();
    render(
      <ProductCategoryCard
        category={{ ...base, categoryId: null, count: null }}
        selected={false}
        onSelect={onSelect}
      />
    );
    const button = screen.getByRole('button', { name: 'Inversores: Indisponível' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it.each([
    ['en', 'Inverters', '1 product'],
    ['es', 'Inversores', '1 producto'],
    ['pt-PT', 'Inversores', '1 produto'],
    ['zh-CN', '逆变器', '1 件产品'],
  ] as const)('localiza o cartão em %s', (locale, name, count) => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi(locale, true));
    render(<ProductCategoryCard category={base} selected={false} onSelect={jest.fn()} />);
    expect(screen.getByRole('button', { name: `${name}: ${count}` })).toHaveAttribute('title', name);
    expect(screen.getByText(name)).toHaveClass('truncate');
    expect(screen.getByText(count)).toHaveClass('truncate');
  });

  it('traduz as seis categorias e estados indisponíveis para chinês', () => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi('zh-CN', true));
    const categories = [
      ['inversores', '逆变器'],
      ['baterias', '电池'],
      ['estruturas', '安装支架'],
      ['carregadores', '充电桩'],
      ['cabos', '线缆与配件'],
      ['microinversores', '微型逆变器'],
    ] as const;
    render(<>{categories.map(([key]) => (
      <ProductCategoryCard key={key} category={{ ...base, key, categoryId: null, count: null }} selected={false} onSelect={jest.fn()} />
    ))}</>);
    categories.forEach(([, label]) => expect(screen.getByText(label)).toHaveClass('truncate'));
    expect(screen.getAllByText('暂无')).toHaveLength(6);
    screen.getAllByRole('button').forEach(button => expect(button).toBeDisabled());
  });

  it('mantém português quando a flag de conteúdo está desligada', () => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi('zh-CN', false));
    render(<ProductCategoryCard category={base} selected={false} onSelect={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Inversores: 1 produto' })).toBeEnabled();
  });
});
