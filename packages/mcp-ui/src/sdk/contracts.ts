import { z } from 'zod';

/**
 * Spec 032 — Avalia Solar Intelligence UI SDK Contracts.
 * Self-contained Zod v4 schemas and pure deterministic domain helpers.
 * No fabricated scores, no PII leakage, and strict finite numeric validation.
 */

import { SDK_SCHEMA_VERSION } from './domain';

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

// Funções puras e a versão do schema ficam em ./domain, sem zod: os widgets
// importam de lá e não carregam todas as definições de schema em tempo de execução.
export * from './domain';
