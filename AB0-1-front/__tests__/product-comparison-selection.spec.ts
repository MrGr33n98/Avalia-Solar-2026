import { changeComparisonSelection, parseComparisonSelection } from '@/lib/products/comparison-selection';

describe('product comparison selection', () => {
  it('preserves order, does not duplicate or toggle on explicit add, and caps at four', () => {
    const a = { id: 1, name: 'A' };
    const selected = [a, { id: 2, name: 'B' }, { id: 3, name: 'C' }, { id: 4, name: 'D' }];
    expect(changeComparisonSelection(selected, a, true)).toEqual(selected);
    expect(changeComparisonSelection(selected, { id: 5, name: 'E' }, true)).toEqual(selected);
    expect(changeComparisonSelection(selected, a, false).map(item => item.id)).toEqual([2, 3, 4]);
  });
  it('rehydrates only unique valid product IDs and tolerates malformed session data', () => {
    expect(parseComparisonSelection('broken')).toEqual([]);
    expect(parseComparisonSelection('{"id":1}')).toEqual([]);
    expect(parseComparisonSelection(JSON.stringify([
      null, { id: -1 }, { id: '1' }, { id: 2, name: 'B', categoryId: 5 },
      { id: 2, name: 'duplicate' }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 },
    ]))).toEqual([{ id: 2, name: 'B', categoryId: 5 }, { id: 3, name: '' }, { id: 4, name: '' }, { id: 5, name: '' }]);
  });
});
