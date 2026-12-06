import { render, screen } from '@testing-library/react';
import CategoryHero from '@/components/categories/CategoryHero';

describe('CategoryHero mobile density', () => {
  it('preserves the banner and keeps compact typography and a 40px mobile icon', () => {
    render(
      <CategoryHero name="Baterias e Armazenamento de Energia" description="Conheça soluções BESS." />
    );
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('Baterias e Armazenamento de Energia');
    expect(title).toHaveClass('text-[18px]', 'line-clamp-2');
    expect(screen.getByText('Conheça soluções BESS.')).not.toHaveClass('hidden');
    expect(screen.getByTestId('category-branding-banner')).toHaveClass('h-[120px]', 'lg:h-[196px]');
    expect(screen.getByAltText('Avalia Solar')).toBeInTheDocument();
    expect(screen.getByText('Compare. Avalie. Escolha.')).toBeInTheDocument();
    expect(screen.getByTestId('category-hero-banner')).toHaveClass('bg-white');
    const icon = screen.getByTestId('category-hero-identity').querySelector('[data-motion-preset]');
    expect(icon).toHaveClass('h-10', 'w-10', 'shrink-0', 'md:h-24', 'md:w-24');
    expect(icon).not.toHaveClass('h-full', 'w-full');
    expect(title.parentElement).toHaveClass('min-w-0', 'flex-1');
    expect(screen.getByTestId('category-hero-banner').nextElementSibling).toBe(screen.getByTestId('category-hero-identity'));
  });

  it('hides exact duplicate category descriptions only on mobile without removing the copy', () => {
    render(
      <CategoryHero
        name="Baterias e Armazenamento de Energia"
        description="Baterias e Armazenamento de Energia"
      />
    );

    const description = screen.getByText('Baterias e Armazenamento de Energia', { selector: 'p' });
    expect(description).toHaveClass('hidden', 'md:line-clamp-2');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});
