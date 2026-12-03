import { z } from 'zod';

/**
 * Spec 032 — Avalia Solar Intelligence UI SDK Contracts.
 * Self-contained Zod v4 schemas and pure deterministic domain helpers.
 * No fabricated scores, no PII leakage, and strict finite numeric validation.
 */

export const SDK_SCHEMA_VERSION = '1.0.0' as const;

export const SdkSourceTypeSchema = z.enum([
  'company_declared',
  'platform_verified',
  'review_aggregate',
  'platform_derived',
  'private_tenant_analytics',
  'private_user_session',
  'unknown',
]);

export type SdkSourceType = z.infer<typeof SdkSourceTypeSchema>;

export const MetricStatusSchema = z.enum([
  'observed',
  'insufficient',
  'unknown',
  'stale',
  'not_authorized',
]);

export type MetricStatus = z.infer<typeof MetricStatusSchema>;

export const WidgetStateSchema = z.enum([
  'ready',
  'loading',
  'empty',
  'error',
  'insufficient',
  'unknown',
  'stale',
  'not_authorized',
  'denied',
]);

export type WidgetState = z.infer<typeof WidgetStateSchema>;

export const VerificationStateSchema = z.enum(['platform_verified', 'unverified']);

export const CompanyIdentitySchema = z.object({
  company_id: z.number().int().positive(),
  name: z.string().min(1),
  slug: z.string().min(1),
  logo_url: z.string().nullable().optional(),
  profile_url: z.string().nullable().optional(),
  verification_state: VerificationStateSchema.default('unverified'),
  image_version: z.string().nullable().optional(),
});

export type CompanyIdentity = z.infer<typeof CompanyIdentitySchema>;

export const IntelligenceScopeSchema = z.object({
  segment_id: z.string().nullable().optional(),
  segment_label: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  period_start: z.string().nullable().optional(),
  period_end: z.string().nullable().optional(),
  period_label: z.string().nullable().optional(),
  cohort_id: z.string().nullable().optional(),
  currency: z.string().default('BRL'),
});

export type IntelligenceScope = z.infer<typeof IntelligenceScopeSchema>;

export const IntelligenceMethodologySchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  label: z.string().min(1),
  url: z.string().nullable().optional(),
  approved: z.boolean().default(true),
});

export type IntelligenceMethodology = z.infer<typeof IntelligenceMethodologySchema>;

export const IntelligenceEvidenceItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  source_type: SdkSourceTypeSchema,
  public_url: z.string().nullable().optional(),
  observed_at: z.string().nullable().optional(),
  coverage: z.string().nullable().optional(),
});

export type IntelligenceEvidenceItem = z.infer<typeof IntelligenceEvidenceItemSchema>;

export const IntelligenceMetricSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.number().finite().nullable(),
  unit: z.enum(['score', 'count', 'percent', 'pp', 'currency_brl', 'kwp', 'brl_per_kwp', 'hours', 'days', 'years', 'ratio', 'text']).default('count'),
  display_text: z.string().nullable().optional(),
  denominator: z.number().finite().nullable().optional(),
  sample_size: z.number().int().min(0).nullable().optional(),
  status: MetricStatusSchema.default('observed'),
  delta: z.number().finite().nullable().optional(),
  delta_unit: z.enum(['percent', 'pp', 'points']).optional(),
  note: z.string().nullable().optional(),
});

export type IntelligenceMetric = z.infer<typeof IntelligenceMetricSchema>;

export const IntelligenceEnvelopeMetaSchema = z.object({
  schema_version: z.literal(SDK_SCHEMA_VERSION).default(SDK_SCHEMA_VERSION),
  data_as_of: z.string().min(1),
  source_type: SdkSourceTypeSchema,
  scope: IntelligenceScopeSchema.optional(),
  methodology: IntelligenceMethodologySchema.nullable().optional(),
  evidence: z.array(IntelligenceEvidenceItemSchema).default([]),
  limitations: z.array(z.string()).default([]),
  state: WidgetStateSchema.default('ready'),
  state_reason: z.string().nullable().optional(),
  execution_enabled: z.literal(false).default(false),
});

export type IntelligenceEnvelopeMeta = z.infer<typeof IntelligenceEnvelopeMetaSchema>;

export function isValidFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function computeCohortBestDelta(
  value: number | null,
  cohortValues: ReadonlyArray<number | null>,
  higherIsBetter = true
): number | null {
  if (!isValidFiniteNumber(value)) return null;
  const valid = cohortValues.filter(isValidFiniteNumber);
  if (valid.length === 0) return null;
  const best = higherIsBetter ? Math.max(...valid) : Math.min(...valid);
  return Number((value - best).toFixed(2));
}

export interface RevenueSimulationInput {
  visits: number | null;
  conversionRatePct: number | null;
  closeRatePct: number | null;
  averageTicketBrl: number | null;
}

export interface RevenueSimulationResult {
  valid: boolean;
  contacts: number | null;
  expectedSales: number | null;
  grossRevenueBrl: number | null;
}

/**
 * Spec 032 EI16 — RevenueOpportunitySimulator pure arithmetic.
 * Never performs intermediate rounding; returns null when inputs are non-finite or negative.
 */
export function calculateRevenueSimulation(input: RevenueSimulationInput): RevenueSimulationResult {
  const { visits, conversionRatePct, closeRatePct, averageTicketBrl } = input;
  const valid =
    isValidFiniteNumber(visits) &&
    visits >= 0 &&
    isValidFiniteNumber(conversionRatePct) &&
    conversionRatePct >= 0 &&
    conversionRatePct <= 100 &&
    isValidFiniteNumber(closeRatePct) &&
    closeRatePct >= 0 &&
    closeRatePct <= 100 &&
    isValidFiniteNumber(averageTicketBrl) &&
    averageTicketBrl >= 0;

  if (!valid) {
    return { valid: false, contacts: null, expectedSales: null, grossRevenueBrl: null };
  }

  const contacts = visits * (conversionRatePct / 100);
  const expectedSales = contacts * (closeRatePct / 100);
  const grossRevenueBrl = expectedSales * averageTicketBrl;

  return { valid: true, contacts, expectedSales, grossRevenueBrl };
}

export interface QuoteCalculationResult {
  pricePerKwpBrl: number | null;
  estimatedAnnualKwh: number | null;
}

/**
 * Spec 032 PC03 — SolarQuoteAnalyzer pure unit calculation.
 * Computes R$/kWp only when power > 0 and value >= 0. Never fabricates engineering approval.
 */
export function calculateQuoteMetrics(
  totalValueBrl: number | null,
  systemPowerKwp: number | null,
  specificYieldKwhPerKwp = 1440
): QuoteCalculationResult {
  const validPower = isValidFiniteNumber(systemPowerKwp) && systemPowerKwp > 0;
  const validValue = isValidFiniteNumber(totalValueBrl) && totalValueBrl >= 0;

  return {
    pricePerKwpBrl: validPower && validValue ? totalValueBrl / systemPowerKwp : null,
    estimatedAnnualKwh: validPower ? systemPowerKwp * specificYieldKwhPerKwp : null,
  };
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions/gi,
  /system\s*prompt/gi,
  /you\s+are\s+now/gi,
  /<script[\s\S]*?>[\s\S]*?<\/script>/gi,
];

const PII_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF_REDACTED]'],
  [/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ_REDACTED]'],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_REDACTED]'],
  [/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9?\d{4}-?\d{4})\b/g, '[PHONE_REDACTED]'],
];

/**
 * Treats uploaded/extracted proposal text strictly as untrusted data:
 * redacts private PII and neutralizes prompt-injection directives.
 */
export function sanitizeQuoteText(raw: string): string {
  let clean = String(raw || '').slice(0, 8000);
  for (const [pattern, replacement] of PII_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    clean = clean.replace(pattern, '[TEXTO_NEUTRALIZADO]');
  }
  return clean.trim();
}
