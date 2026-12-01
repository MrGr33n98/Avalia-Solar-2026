import { searchText } from '@/lib/i18n/search-copy';
describe('localized search interface', () => {
  it('preserves query and pagination values', () => {
    expect(searchText('en', 'Resultados para “{query}”', { query: 'WEG' })).toBe('Results for “WEG”');
    expect(searchText('zh-CN', 'Página {page}', { page: '2' })).toBe('第 2 页');
    expect(searchText('pt-BR', 'Filtros')).toBe('Filtros');
    expect(searchText('es', 'Marca')).toBe('Marca');
  });
  it('localizes card counts, prices and fallback labels without changing numbers', () => {
    expect(searchText('en', 'Preço sob consulta')).toBe('Price on request');
    expect(searchText('en', '{count} empresa encontrada', { count: '1' })).toBe('1 company found');
    expect(searchText('zh-CN', '{count} avaliações', { count: '2' })).toBe('2 条评价');
    expect(searchText('es', 'Fundada em {year}', { year: '2020' })).toBe('Fundada en 2020');
  });
});
