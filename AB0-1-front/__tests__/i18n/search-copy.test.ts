import { searchText } from '@/lib/i18n/search-copy';
describe('localized search interface', () => {
  it('preserves query and pagination values', () => {
    expect(searchText('en', 'Resultados para “{query}”', { query: 'WEG' })).toBe('Results for “WEG”');
    expect(searchText('zh-CN', 'Página {page}', { page: '2' })).toBe('第 2 页');
    expect(searchText('pt-BR', 'Filtros')).toBe('Filtros');
    expect(searchText('es', 'Marca')).toBe('Marca');
  });
});
