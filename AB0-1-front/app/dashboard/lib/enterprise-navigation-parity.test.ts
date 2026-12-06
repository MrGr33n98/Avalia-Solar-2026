import { DASHBOARD_NAVIGATION, getFlatNavigationByContext } from '@/config/navigation';

describe('Ultra Pro Glass navigation parity', () => {
  it('retains all canonical destinations and respects the existing AI flag', () => {
    const expected = ['overview','analytics','buyer-intent','tracking-attribution','ranking-performance','reviews','review-forms','marketing-widgets','trust-widget','avalia-badges','leads','live-inbox','proposals','quote-form','product-general','product-categories','product-catalog','product-downloads','materials','media','sector-questions','product-banner','product-sponsored-description','integrations','team-management','product-pricing','settings','product-support'];
    if (process.env.NEXT_PUBLIC_COMPANY_AI_STUDIO_ENABLED === 'true') expected.push('ai-assistant');
    const actual = getFlatNavigationByContext('operational').map(item => item.id);
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(DASHBOARD_NAVIGATION).toHaveLength(8);
  });
});
