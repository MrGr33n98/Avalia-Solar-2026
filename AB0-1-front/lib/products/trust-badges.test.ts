import { hasVerifiedProductCertification, hasVerifiedSupplier } from './trust-badges';
import type { Product } from '@/lib/api';

const now = Date.parse('2026-12-03T12:00:00Z');
const proof: NonNullable<Product['certification']> = {
  status: 'verified', product_id: 1, issuer: 'Test issuer',
  reference: 'TEST-1', verified_at: '2026-01-01T00:00:00Z',
  expires_at: '2027-01-01T00:00:00Z',
};

describe('product trust badges', () => {
  it('distinguishes supplier verification from technical certification', () => {
    expect(hasVerifiedSupplier({ company: { verified: true } })).toBe(true);
    expect(hasVerifiedSupplier({ company: { verified: false } })).toBe(false);
    expect(hasVerifiedSupplier({})).toBe(false);
    expect(hasVerifiedProductCertification({ id: 1 }, now)).toBe(false);
    expect(hasVerifiedProductCertification({ id: 1, certification: proof }, now)).toBe(true);
  });

  it('fails closed on missing, wrong-product, pending, revoked or expired evidence', () => {
    for (const certification of [
      { ...proof, product_id: 2 },
      { ...proof, status: 'pending' as const },
      { ...proof, status: 'revoked' as const },
      { ...proof, status: 'expired' as const },
      { ...proof, reference: '' },
      { ...proof, issuer: ' ' },
      { ...proof, verified_at: 'invalid' },
      { ...proof, verified_at: '2027-01-01' },
      { ...proof, expires_at: '2025-01-01' },
      { ...proof, expires_at: 'invalid' },
    ]) {
      expect(hasVerifiedProductCertification({ id: 1, certification }, now)).toBe(false);
    }
  });
});
