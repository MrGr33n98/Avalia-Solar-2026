import { fireEvent, render, screen } from '@testing-library/react';
import { ConversationList } from './ConversationList';

jest.mock('@/components/i18n/useReviewsFlowCopy', () => ({
  useReviewsFlowCopy: () => ({ t: (value: string) => value }),
}));

describe('ConversationList mobile navigation', () => {
  const props = {
    conversations: [],
    selectedId: null,
    viewerRole: 'User' as const,
    isLoading: false,
    onSelect: jest.fn(),
  };

  it('provides an accessible, non-destructive close link and keeps refresh independent', () => {
    const refresh = jest.fn();
    render(<ConversationList {...props} exitHref="/review-dashboard" onRefresh={refresh} />);
    expect(screen.getByRole('link', { name: 'Fechar mensagens' })).toHaveAttribute('href', '/review-dashboard');
    fireEvent.click(screen.getByTitle('Atualizar conversas'));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('does not create an exit link without a destination', () => {
    render(<ConversationList {...props} />);
    expect(screen.queryByRole('link', { name: 'Fechar mensagens' })).not.toBeInTheDocument();
  });
});
