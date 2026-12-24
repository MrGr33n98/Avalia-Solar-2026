import type {
  DeclaredSupplierRelationship,
  ProductComparisonCellSchema,
  ProductSpecification,
} from '../../contracts/products';
import type { z } from 'zod';

type VerificationStatus =
  | ProductSpecification['verification_status']
  | z.infer<typeof ProductComparisonCellSchema>['verification_status'];

const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: 'Verificado documentalmente',
  source_reported: 'Declarado pela fonte',
  conflicted: 'Em divergência',
  revoked: 'Evidência revogada',
  unverified: 'Não auditado',
  missing: 'Não informado',
  not_applicable: 'Não aplicável',
};

const RELATIONSHIP_LABELS: Record<DeclaredSupplierRelationship['relationship_type'], string> = {
  catalog_owner: 'Responsável pelo cadastro',
  manufacturer: 'Fabricante',
  distributor: 'Distribuidor cadastrado',
  reseller: 'Revendedor cadastrado',
  installer: 'Integrador cadastrado',
  authorized_partner: 'Parceiro declarado',
};

const NON_COMPARABLE_REASONS: Record<string, string> = {
  conditions_unverified: 'Condições de ensaio/evidência não auditadas',
  incompatible_units: 'Unidades incompatíveis entre si',
  heterogeneous_family: 'Famílias técnicas distintas',
  missing_values: 'Valores ausentes na amostra',
};

export function verificationStatusLabel(status: VerificationStatus): string {
  return VERIFICATION_LABELS[status] ?? 'Não informado';
}

export function relationshipTypeLabel(
  kind: DeclaredSupplierRelationship['relationship_type']
): string {
  return RELATIONSHIP_LABELS[kind] ?? 'Vínculo cadastral';
}

export function nonComparableReasonLabel(reason: string | null | undefined): string {
  if (!reason) return 'Critério não comparável conclusivamente';
  return NON_COMPARABLE_REASONS[reason] ?? reason;
}

export function formatSpecValue(
  value: ProductSpecification['value'],
  unit?: string | null,
  locale = 'pt-BR'
): string {
  if (value === null || value === undefined) return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'number') {
    const num = value.toLocaleString(locale, { maximumFractionDigits: 2 });
    return unit ? `${num} ${unit}` : num;
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : 'Não informado';
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value);
    return entries.length > 0
      ? entries.map(([k, v]) => `${k}: ${String(v)}`).join(' · ')
      : 'Não informado';
  }
  const text = String(value).trim();
  if (!text) return 'Não informado';
  return unit && !text.endsWith(unit) ? `${text} ${unit}` : text;
}

export function isStaleSnapshot(dataAsOf: string, maxAgeHours = 72): boolean {
  const parsed = Date.parse(dataAsOf);
  if (Number.isNaN(parsed)) return false;
  const ageMs = Date.now() - parsed;
  return ageMs > maxAgeHours * 60 * 60 * 1000;
}
