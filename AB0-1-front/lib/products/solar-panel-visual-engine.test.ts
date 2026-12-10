import {
  isSolarPanelProduct,
  resolveProductIllustrativeFallback,
  resolveSolarPanelTemplate,
} from './solar-panel-visual-engine';
import {
  isQuickFilterActive,
  SOLAR_TECH_QUICK_FILTERS,
  toggleStructuredQuickFilter,
} from '@/components/products/ProductQuickFilters';

describe('Solar Panel Product Visual Engine (W6)', () => {
  it('resolves flexible > bipv > bifacial > full-black > thin-film > poly > mono > generic', () => {
    expect(
      resolveSolarPanelTemplate({ name: 'Flex 200W', technology: 'Flexible, Bifacial' }).templateKey
    ).toBe('flexible');

    expect(
      resolveSolarPanelTemplate({ name: 'Solar Glass BIPV 350W', technology: 'BIPV, Bifacial' })
        .templateKey
    ).toBe('bipv');

    expect(
      resolveSolarPanelTemplate({ name: 'Vertex S+ 445W', technology: 'Bifacial, TOPCon, N-type' })
        .templateKey
    ).toBe('bifacial');

    expect(
      resolveSolarPanelTemplate({ name: 'Neostar Full Black 455W', technology: 'TOPCon, N-type' })
        .templateKey
    ).toBe('full-black');

    expect(
      resolveSolarPanelTemplate({ name: 'Series 7', technology: 'Thin Film CdTe' }).templateKey
    ).toBe('thin-film');

    expect(
      resolveSolarPanelTemplate({ name: 'Poly 330W', technology: 'Polycrystalline' }).templateKey
    ).toBe('polycrystalline');

    expect(
      resolveSolarPanelTemplate({ name: 'Mono 550W', technology: 'Monocrystalline' }).templateKey
    ).toBe('monocrystalline');
  });

  it('never infers physical construction from TOPCon, HJT, PERC, N-Type, or Back Contact alone', () => {
    for (const tech of ['TOPCon', 'HJT', 'PERC', 'N-Type', 'Back Contact', 'TOPCon, N-Type']) {
      const res = resolveSolarPanelTemplate({ name: 'Model X 580W', technology: tech });
      expect(res.templateKey).toBe('generic');
      expect(res.src).toBe('/product-templates/solar-panel/generic.webp');
      expect(res.isIllustrative).toBe(true);
      expect(res.illustrativeLabel).toBe('Imagem ilustrativa');
    }
  });

  it('falls back to generic when cell materials conflict', () => {
    const res = resolveSolarPanelTemplate({
      name: 'Hybrid Module',
      technology: 'Monocrystalline, Polycrystalline',
    });
    expect(res.templateKey).toBe('generic');
    expect(res.reason).toBe('fallback:conflicting_cell_material');
  });

  it('does not apply solar panel templates to inverters or batteries', () => {
    expect(
      isSolarPanelProduct({
        name: 'Inversor Growatt 5kW',
        categories: [{ name: 'Inversores', seo_url: 'inversores' }],
      })
    ).toBe(false);

    expect(
      resolveProductIllustrativeFallback({
        name: 'Bateria LFP 5kWh',
        categories: [{ name: 'Baterias', seo_url: 'baterias' }],
        specs: [],
      })
    ).toBeNull();
  });
});

describe('Structured Quick Filters (W10)', () => {
  it('toggles structured technical specs without affecting text search', () => {
    const topcon = SOLAR_TECH_QUICK_FILTERS.find((f) => f.key === 'topcon')!;
    const hjt = SOLAR_TECH_QUICK_FILTERS.find((f) => f.key === 'hjt')!;
    const bifacial = SOLAR_TECH_QUICK_FILTERS.find((f) => f.key === 'bifacial')!;

    let specs = toggleStructuredQuickFilter({}, topcon);
    expect(specs).toEqual({ cell_architectures: 'topcon' });
    expect(isQuickFilterActive(specs, topcon)).toBe(true);

    specs = toggleStructuredQuickFilter(specs, hjt);
    expect(specs).toEqual({ cell_architectures: ['hjt', 'topcon'] });

    specs = toggleStructuredQuickFilter(specs, bifacial);
    expect(specs).toEqual({ cell_architectures: ['hjt', 'topcon'], bifacial: true });

    specs = toggleStructuredQuickFilter(specs, topcon);
    expect(specs).toEqual({ cell_architectures: 'hjt', bifacial: true });
  });
});

