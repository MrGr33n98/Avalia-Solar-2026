import { extractPowerKwp, sortProposals } from './marketplace-proposals';
import type { MarketplaceProposal } from '@/lib/api';

const make = (id: number, cents: number, created: string): MarketplaceProposal =>
  ({
    id,
    reference: `AS-${id}`,
    status: 'sent',
    total_cents: cents,
    currency: 'BRL',
    created_at: created,
    company: { id, name: `Empresa ${id}` },
    version: null,
  }) as MarketplaceProposal;

// Spec 034 — G-PRO-02 / G-REQ-04
describe('sortProposals', () => {
  const list = [
    make(1, 0, '2026-10-03T00:00:00Z'),
    make(2, 3_000_000, '2026-10-01T00:00:00Z'),
    make(3, 2_000_000, '2026-10-02T00:00:00Z'),
  ];

  it('não trata preço desconhecido como o menor preço', () => {
    expect(sortProposals(list, 'lowest').map((p) => p.id)).toEqual([3, 2, 1]);
  });

  it('mantém preço desconhecido no fim também no maior preço', () => {
    expect(sortProposals(list, 'highest').map((p) => p.id)).toEqual([2, 3, 1]);
  });

  it('ordena por data sem mutar a lista original', () => {
    expect(sortProposals(list, 'recent').map((p) => p.id)).toEqual([1, 3, 2]);
    expect(sortProposals(list, 'oldest').map((p) => p.id)).toEqual([2, 3, 1]);
    expect(list.map((p) => p.id)).toEqual([1, 2, 3]);
  });
});

describe('extractPowerKwp', () => {
  it('extrai potência em kWp/kW', () => {
    expect(extractPowerKwp('8.5 kWp')).toBe('8,5');
    expect(extractPowerKwp('10 kW')).toBe('10');
  });

  it('não converte consumo em kWh em potência', () => {
    expect(extractPowerKwp('450 kWh/mês')).toBeNull();
    expect(extractPowerKwp(null)).toBeNull();
  });
});
