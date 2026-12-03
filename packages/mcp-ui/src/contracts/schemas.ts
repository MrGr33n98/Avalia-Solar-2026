import { z } from 'zod';

// Reuse immutable Zod validators across the v1 envelopes to avoid duplicating
// construction code in the self-contained widgets. Validation is unchanged.
const positiveId = z.number().int().positive();
const requiredString = z.string().min(1);
const optionalText = z.string().nullable().optional();
const url = z.string().url();
const optionalUrl = url.nullable().optional();
const verificationState = z.enum(['platform_verified', 'unverified']);
const nonnegativeInt = z.number().int().min(0);
const strings = z.array(z.string());

export const CONTRACT_VERSION = '1.0.0' as const;

export const SourceTypeSchema = z.enum([
  'company_declared',
  'platform_verified',
  'review_aggregate',
  'platform_derived',
  'unknown',
]);

export function createEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    schema_version: z.literal(CONTRACT_VERSION),
    data_as_of: requiredString,
    source_type: SourceTypeSchema,
    data: dataSchema,
    limitations: strings,
  });
}

export const TranslationSchema = z.object({
  requested_locale: z.enum(['pt-BR', 'en', 'es', 'pt-PT', 'zh-CN']),
  source_locale: z.literal('pt-BR'),
  translated_fields: strings,
  fallback_fields: strings,
});
export const CategoryTagSchema = z.object({
  id: positiveId,
  name: requiredString,
  slug: requiredString,
  translation: TranslationSchema.optional(),
});

export const SolarCategorySchema = CategoryTagSchema.extend({
  description: optionalText,
  parent_id: z.number().int().nullable().optional(),
  vertical: optionalText,
});

export const IntegratorSchema = z.object({
  id: positiveId,
  name: requiredString,
  slug: requiredString,
  profile_url: url,
  logo_url: optionalUrl,
  image_version: optionalText,
  headquarters: z.object({
    city: optionalText,
    state: optionalText,
    country_code: z.string().length(2).nullable().optional(),
  }),
  declared_coverage: z.object({
    states: strings,
    cities: strings,
  }),
  verification_state: verificationState,
  rating_average: z.number().nullable(),
  rating_count: nonnegativeInt,
  categories: z.array(CategoryTagSchema),
  description: z.string().optional(),
  translation: TranslationSchema.optional(),
  services: strings.optional(),
  hero_carousel: z.object({
    version: positiveId,
    enabled: z.boolean(),
    slides: z.array(z.object({
      id: positiveId,
      slot: z.number().int().min(1).max(3),
      position: z.number().int(),
      image_url: z.string(),
      width: positiveId.nullable().optional(),
      height: positiveId.nullable().optional(),
      alt_text: z.string(),
    })).max(3),
  }).optional(),
});

export const ListIntegratorsPayloadSchema = createEnvelopeSchema(
  z.object({
    integrators: z.array(IntegratorSchema),
    next_cursor: optionalText,
  })
);

export const ShowIntegratorProfilePayloadSchema = createEnvelopeSchema(
  z.object({
    integrator: IntegratorSchema,
  })
);

export const ListSolarCategoriesPayloadSchema = createEnvelopeSchema(
  z.object({
    categories: z.array(SolarCategorySchema),
    next_cursor: optionalText,
  })
);

/** Identidade pública da empresa nos payloads v1 (mesmo formato do SDK v2). */
export const PublicCompanyIdentitySchema = z.object({
  company_id: positiveId,
  name: requiredString,
  slug: requiredString,
  logo_url: optionalUrl,
  image_version: optionalText,
  profile_url: url.optional(),
  verification_state: verificationState,
});

export const GetIntegratorReputationPayloadSchema = createEnvelopeSchema(
  z.object({
    company: PublicCompanyIdentitySchema.optional(),
    total_approved: nonnegativeInt,
    average_rating: z.number().min(1).max(5).nullable(),
    rating_distribution: z.record(z.string(), nonnegativeInt),
    verified_total: nonnegativeInt,
    replied_total: nonnegativeInt,
    sample_size: nonnegativeInt,
  })
);

export const ComparisonCompanySchema = z.object({
  id: positiveId,
  name: requiredString,
  slug: requiredString,
  profile_url: url,
  logo_url: optionalUrl,
  image_version: optionalText,
  verification_state: verificationState,
});

export const CompareIntegratorsPayloadSchema = createEnvelopeSchema(
  z.object({
    companies: z.array(ComparisonCompanySchema).min(2).max(3),
    comparison_matrix: z.record(z.string(), z.record(z.string(), z.unknown())),
    unknown_fields: strings,
    criteria_used: strings,
  })
);

export type CategoryTag = z.infer<typeof CategoryTagSchema>;
export type SolarCategory = z.infer<typeof SolarCategorySchema>;
export type Integrator = z.infer<typeof IntegratorSchema>;
export type ListIntegratorsPayload = z.infer<typeof ListIntegratorsPayloadSchema>;
export type ShowIntegratorProfilePayload = z.infer<typeof ShowIntegratorProfilePayloadSchema>;
export type ListSolarCategoriesPayload = z.infer<typeof ListSolarCategoriesPayloadSchema>;
export type GetIntegratorReputationPayload = z.infer<typeof GetIntegratorReputationPayloadSchema>;
export type CompareIntegratorsPayload = z.infer<typeof CompareIntegratorsPayloadSchema>;

