import type { ProductCompanyRelationship } from './api';

const SUPPLIER_RELATIONSHIP_TYPES = new Set(['distributor', 'reseller', 'authorized_partner']);

export function getAuthorizedProductSuppliers(
  relationships: ProductCompanyRelationship[] = []
): ProductCompanyRelationship[] {
  return relationships.filter(
    (relationship) =>
      relationship.authorized && SUPPLIER_RELATIONSHIP_TYPES.has(relationship.relationship_type)
  );
}
