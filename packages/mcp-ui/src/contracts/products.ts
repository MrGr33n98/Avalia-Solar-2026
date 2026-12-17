import { z } from 'zod';
import { CONTRACT_VERSION, SourceTypeSchema, createEnvelopeSchema } from './schemas';

const positiveId = z.number().int().positive();
const requiredString = z.string().min(1);
const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();
const nullableBoolean = z.boolean().nullable();
const url = z.string().url();
const optionalUrl = url.nullable();
const verificationState = z.enum(['platform_verified', 'unverified']);

export const ProductFamilySchema = z.object({
  product_type: nullableString,
  label: nullableString,
});

export const BrandIdentitySchema = z.object({
  id: positiveId,
  name: requiredString,
  slug: requiredString,
  logo_url: optionalUrl,
  initials: nullableString,
});
export type BrandIdentity = z.infer<typeof BrandIdentitySchema>;

export const ManufacturerIdentitySchema = z.object({
  company_id: positiveId,
  name: requiredString,
  slug: requiredString,
  profile_url: url,
  logo_url: optionalUrl,
  verification_state: verificationState,
});

export const CommercialOfferSchema = z.object({
  offer_id: positiveId.nullable(),
  availability: z.enum(['unknown', 'declared']),
  price: nullableNumber,
  currency: z.enum(['BRL']).nullable(),
  stock: z.number().int().min(0).nullable(),
  lead_time_days: z.number().int().min(0).nullable(),
  installation_available: nullableBoolean,
  coverage: z.unknown().nullable(),
  commercial_terms: z.unknown().nullable(),
});

export const DeclaredSupplierRelationshipSchema = z.object({
  company_id: positiveId,
  company_name: requiredString,
  company_slug: requiredString,
  company_logo_url: optionalUrl,
  profile_url: url,
  relationship_type: z.enum([
    'catalog_owner',
    'manufacturer',
    'distributor',
    'reseller',
    'installer',
    'authorized_partner',
  ]),
  verification_state: verificationState,
  authorized: z.boolean(),
  declaration_only: z.boolean(),
  availability: z.enum(['unknown', 'declared']),
  territories: z.array(z.string()),
  offers: z.array(CommercialOfferSchema),
});

export const ProductEvidenceSchema = z.object({
  status: z.enum(['verified', 'source_reported', 'conflicted', 'revoked', 'unverified']),
  source_url: optionalUrl,
  source_locator: nullableString,
  document_revision: nullableString,
  measurement_condition: nullableString,
  observed_at: nullableString,
  verified_at: nullableString,
});

export const SpecScalarOrRangeValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
  z.record(z.string(), z.unknown()),
  z.null(),
]);

export const ProductSpecificationSchema = z.object({
  key: requiredString,
  label: requiredString,
  product_type: requiredString,
  value_type: z.enum(['decimal', 'integer', 'boolean', 'enum', 'multienum', 'string', 'range', 'json']),
  value: SpecScalarOrRangeValueSchema,
  original_unit: nullableString,
  normalized_unit: nullableString,
  verification_status: z.enum(['verified', 'source_reported', 'conflicted', 'revoked', 'unverified']),
  measurement_condition: nullableString,
  comparison_eligible: z.boolean(),
  ranking_eligible: z.boolean(),
  evidence: ProductEvidenceSchema.nullable(),
});

export const ProductVisualSchema = z.object({
  kind: z.enum(['official', 'illustrative', 'none']),
  src: optionalUrl,
  is_illustrative: z.boolean(),
  label: requiredString,
  template_key: nullableString,
  alt: requiredString,
  reason: requiredString,
  image_status: z.enum([
    'official',
    'illustrative_template',
    'missing_in_db',
    'blocked_origin',
    'invalid_url',
  ]),
});
export type ProductVisual = z.infer<typeof ProductVisualSchema>;

export const ProductIdentitySchema = z.object({
  id: positiveId,
  name: requiredString,
  sku: requiredString,
  slug: nullableString,
  detail_url: optionalUrl,
  image_url: optionalUrl,
  visual: ProductVisualSchema.nullable().optional(),
  product_family: ProductFamilySchema,
  brand: BrandIdentitySchema.nullable(),
  manufacturer: ManufacturerIdentitySchema.nullable(),
});

export const ProductCategoryRefSchema = z.object({
  id: positiveId,
  name: requiredString,
  slug: nullableString,
});

export const ProductSummarySchema = z.object({
  identity: ProductIdentitySchema,
  short_description: nullableString,
  categories: z.array(ProductCategoryRefSchema),
  key_specifications: z.array(ProductSpecificationSchema),
  declared_suppliers_count: z.number().int().min(0),
  offer_available: z.boolean(),
  verification_summary: z.object({
    verified_specs_count: z.number().int().min(0),
    source_reported_specs_count: z.number().int().min(0),
    total_specs_count: z.number().int().min(0),
  }),
});

export const ProductVariantSchema = z.object({
  id: positiveId,
  sku: requiredString,
  name: requiredString,
  slug: nullableString,
  detail_url: optionalUrl,
  relation_kind: z.enum(['sibling_model', 'family_variant']),
  distinguishing_specs: z.array(ProductSpecificationSchema),
});

export const ProductDetailSchema = z.object({
  identity: ProductIdentitySchema,
  short_description: nullableString,
  description: nullableString,
  image_urls: z.array(url),
  categories: z.array(ProductCategoryRefSchema),
  specifications: z.array(ProductSpecificationSchema),
  declared_suppliers: z.array(DeclaredSupplierRelationshipSchema),
  variants: z.array(ProductVariantSchema),
  commercial_offer: CommercialOfferSchema,
});

export const ProductComparisonCellSchema = z.object({
  product_id: positiveId,
  value: SpecScalarOrRangeValueSchema,
  original_unit: nullableString,
  normalized_unit: nullableString,
  verification_status: z.enum([
    'verified',
    'source_reported',
    'conflicted',
    'revoked',
    'missing',
    'not_applicable',
  ]),
  measurement_condition: nullableString,
  comparison_eligible: z.boolean(),
  ranking_eligible: z.literal(false),
  evidence: ProductEvidenceSchema.nullable(),
});

export const ProductComparisonRowSchema = z.object({
  key: requiredString,
  label: requiredString,
  family: requiredString,
  unit: nullableString,
  type: requiredString,
  conclusive_comparable: z.boolean(),
  non_comparable_reason: nullableString,
  values: z.array(ProductComparisonCellSchema),
});

export const ProductComparisonSchema = z.object({
  comparison_mode: z.enum(['homogeneous', 'heterogeneous', 'unresolved']),
  conclusive_comparison_allowed: z.boolean(),
  descriptive_display_allowed: z.literal(true),
  ranking_disabled_reason: requiredString,
  products: z.array(ProductIdentitySchema).min(2).max(4),
  conclusive_rows: z.array(ProductComparisonRowSchema),
  descriptive_rows: z.array(ProductComparisonRowSchema),
  non_comparable: z.array(
    z.object({
      key: requiredString,
      label: requiredString,
      unit: nullableString,
      type: requiredString,
      reason: requiredString,
    })
  ),
  technical_coverage: z.record(
    z.string(),
    z.object({
      reported: z.number().int().min(0),
      verified: z.number().int().min(0),
      total: z.number().int().min(0),
    })
  ),
});

export const ProductFacetOptionSchema = z.object({
  value: z.union([z.string(), z.boolean()]),
  count: z.number().int().min(0),
});

export const ProductFacetSchema = z.object({
  key: requiredString,
  label: requiredString,
  type: requiredString,
  unit: nullableString,
  product_type: requiredString,
  seo_weight: z.number().min(0),
  available_count: z.number().int().min(0),
  options: z.union([
    z.array(ProductFacetOptionSchema),
    z.object({ min: nullableNumber, max: nullableNumber }),
    z.null(),
  ]),
});

export const SearchProductsPayloadSchema = createEnvelopeSchema(
  z.object({
    products: z.array(ProductSummarySchema),
    total_count: z.number().int().min(0),
    next_cursor: nullableString,
    applied_filters: z.record(z.string(), z.unknown()),
  })
);

export const GetProductDetailsPayloadSchema = createEnvelopeSchema(
  z.object({
    product: ProductDetailSchema,
  })
);

export const CompareProductsPayloadSchema = createEnvelopeSchema(ProductComparisonSchema);

export const GetProductFacetsPayloadSchema = createEnvelopeSchema(
  z.object({
    product_type: nullableString,
    families: z.array(
      z.object({
        product_type: requiredString,
        label: requiredString,
        filterable_specs_count: z.number().int().min(0),
        comparable_specs_count: z.number().int().min(0),
      })
    ),
    facets: z.array(ProductFacetSchema),
    categories: z.array(
      z.object({
        id: positiveId,
        name: requiredString,
        slug: nullableString,
        products_count: z.number().int().min(0),
      })
    ),
    brands: z.array(
      z.object({
        id: positiveId,
        name: requiredString,
        slug: requiredString,
        products_count: z.number().int().min(0),
      })
    ),
  })
);

export type ProductSummary = z.infer<typeof ProductSummarySchema>;
export type ProductIdentity = z.infer<typeof ProductIdentitySchema>;
export type ProductDetail = z.infer<typeof ProductDetailSchema>;
export type ProductSpecification = z.infer<typeof ProductSpecificationSchema>;
export type ProductEvidence = z.infer<typeof ProductEvidenceSchema>;
export type ProductComparison = z.infer<typeof ProductComparisonSchema>;
export type ProductFacet = z.infer<typeof ProductFacetSchema>;
export type ProductVariant = z.infer<typeof ProductVariantSchema>;
export type DeclaredSupplierRelationship = z.infer<typeof DeclaredSupplierRelationshipSchema>;
export type CommercialOffer = z.infer<typeof CommercialOfferSchema>;
export { CONTRACT_VERSION, SourceTypeSchema };
