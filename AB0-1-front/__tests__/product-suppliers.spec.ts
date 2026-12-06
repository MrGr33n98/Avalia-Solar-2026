import type { ProductCompanyRelationship } from '@/lib/api';
import { getAuthorizedProductSuppliers } from '@/lib/product-suppliers';

const relationship = (
  overrides: Partial<ProductCompanyRelationship>
): ProductCompanyRelationship => ({
  company_id: 1,
  company_name: 'Fornecedor Solar',
  company_slug: 'fornecedor-solar',
  relationship_type: 'distributor',
  authorized: true,
  territories: null,
  offers: [],
  ...overrides,
});

describe('getAuthorizedProductSuppliers', () => {
  it('keeps only authorized distributor relationship types', () => {
    const distributor = relationship({ company_id: 1 });
    const reseller = relationship({ company_id: 2, relationship_type: 'reseller' });

    expect(
      getAuthorizedProductSuppliers([
        distributor,
        reseller,
        relationship({ company_id: 3, relationship_type: 'manufacturer' }),
        relationship({ company_id: 4, authorized: false }),
      ])
    ).toEqual([distributor, reseller]);
  });

  it('returns an empty list when no relationships were supplied', () => {
    expect(getAuthorizedProductSuppliers()).toEqual([]);
  });
});
