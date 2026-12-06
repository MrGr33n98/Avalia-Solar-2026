import type { Product } from '@/lib/api';

export function hasVerifiedSupplier(product: Pick<Product, 'company'>): boolean {
  return product.company?.verified === true;
}

export function hasVerifiedProductCertification(
  product: Pick<Product, 'id' | 'certification'>,
  now = Date.now(),
): boolean {
  const evidence = product.certification;
  const nonempty = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;
  if (!evidence || evidence.status !== 'verified' || evidence.product_id !== product.id ||
      !nonempty(evidence.issuer) || !nonempty(evidence.reference) || !nonempty(evidence.verified_at)) {
    return false;
  }
  const verifiedAt = Date.parse(evidence.verified_at);
  if (!Number.isFinite(verifiedAt) || verifiedAt > now) return false;
  if (evidence.expires_at == null) return true;
  return nonempty(evidence.expires_at) && Date.parse(evidence.expires_at) > now;
}
