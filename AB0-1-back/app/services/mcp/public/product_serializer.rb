# frozen_string_literal: true

module Mcp
  module Public
    # Serializes active products into strict public MCP DTOs, keeping Product,
    # Brand, Manufacturer, Family, Variant, Supplier Relationship, and Offer distinct.
    module ProductSerializer
      ORIGIN = 'https://www.avaliasolar.com.br'
      FAMILY_LABELS = {
        'solar.painel' => 'Painéis Solares',
        'solar.inversor' => 'Inversores Solares',
        'solar.bateria' => 'Baterias e Armazenamento',
        'ev.wallbox' => 'Carregadores EV Wallbox',
        'ev.dc_rapido' => 'Carregadores EV DC Rápidos',
        'ev.ocpp_software' => 'Software OCPP'
      }.freeze

      module_function

      def summary(product)
        specs = serialize_specs(product)
        {
          identity: identity(product),
          short_description: clean_text(product.short_description, 240),
          categories: active_categories(product),
          key_specifications: specs.first(6),
          declared_suppliers_count: declared_suppliers(product).size,
          offer_available: active_offers(product).any?,
          verification_summary: {
            verified_specs_count: specs.count { |s| s[:verification_status] == 'verified' },
            source_reported_specs_count: specs.count { |s| s[:verification_status] == 'source_reported' },
            total_specs_count: specs.size
          }
        }
      end

      def detail(product, variants: [])
        offers = active_offers(product)
        {
          identity: identity(product),
          short_description: clean_text(product.short_description, 320),
          description: clean_text(product.description, 1600),
          image_urls: Array(product.image_urls).filter_map { |url| MediaUrl.official_allowed(url) }.first(6),
          categories: active_categories(product),
          specifications: serialize_specs(product),
          declared_suppliers: declared_suppliers(product),
          variants: variants.map { |variant| serialize_variant(variant) },
          commercial_offer: offers.first || empty_offer
        }
      end

      def identity(product)
        family_key = product.product_specifications.filter_map { |s| s.spec_template&.product_type }.first
        resolved_visual = ProductVisualResolver.resolve(product, family_key: family_key)
        {
          id: product.id,
          name: clean_text(product.name, 160) || "Produto #{product.id}",
          sku: product.sku.to_s.first(100),
          slug: Seo::ProductPath.slug(product.id, product.name),
          detail_url: detail_url(product),
          image_url: resolved_visual[:image_url],
          visual: resolved_visual[:visual],
          product_family: {
            product_type: family_key,
            label: family_key ? (FAMILY_LABELS[family_key] || family_key) : nil
          },
          brand: serialize_brand(product.brand),
          manufacturer: serialize_manufacturer(product)
        }
      end

      def serialize_brand(brand)
        return nil unless brand

        {
          id: brand.id,
          name: clean_text(brand.name, 120) || "Marca #{brand.id}",
          slug: brand.slug.to_s,
          logo_url: MediaUrl.allowed(brand.logo_url),
          initials: brand.initials
        }
      end

      def serialize_manufacturer(product)
        rel = product.company_products
                     .select do |cp|
                       cp.status == 'active' &&
                         cp.relationship_type == 'manufacturer' &&
                         cp.company&.active_status?
                     end
                     .min_by { |cp| [cp.authorized? ? 0 : 1, cp.id.to_i] }
        return nil unless rel

        company = rel.company
        {
          company_id: company.id,
          name: clean_text(company.name, 160) || "Empresa #{company.id}",
          slug: company.slug.to_s,
          profile_url: "#{ORIGIN}/companies/#{company.slug}",
          logo_url: CompanyIdentity.safe_logo_url(company),
          verification_state: company.verified? ? 'platform_verified' : 'unverified'
        }
      end

      def declared_suppliers(product)
        rels = product.company_products.select { |cp| cp.status == 'active' && cp.company&.active_status? }
        mapped = rels.map { |rel| serialize_supplier_relationship(rel) }
        return mapped if mapped.any?

        return [] unless product.company&.active_status?

        [legacy_owner_relationship(product.company)]
      end

      def serialize_supplier_relationship(rel)
        company = rel.company
        offers = rel.product_offers.select { |o| o.status == 'active' }.map { |o| serialize_offer(o) }
        {
          company_id: company.id,
          company_name: clean_text(company.name, 160) || "Empresa #{company.id}",
          company_slug: company.slug.to_s,
          company_logo_url: CompanyIdentity.safe_logo_url(company),
          profile_url: "#{ORIGIN}/companies/#{company.slug}",
          relationship_type: rel.relationship_type,
          verification_state: company.verified? ? 'platform_verified' : 'unverified',
          authorized: rel.authorized?,
          declaration_only: true,
          availability: offers.any? ? 'declared' : 'unknown',
          territories: Array(rel.territories),
          offers: offers
        }
      end

      def legacy_owner_relationship(company)
        {
          company_id: company.id,
          company_name: clean_text(company.name, 160) || "Empresa #{company.id}",
          company_slug: company.slug.to_s,
          company_logo_url: CompanyIdentity.safe_logo_url(company),
          profile_url: "#{ORIGIN}/companies/#{company.slug}",
          relationship_type: 'catalog_owner',
          verification_state: company.verified? ? 'platform_verified' : 'unverified',
          authorized: false,
          declaration_only: true,
          availability: 'unknown',
          territories: [],
          offers: []
        }
      end

      def serialize_specs(product)
        product.product_specifications.filter_map do |spec|
          tmpl = spec.spec_template
          next unless tmpl

          ev = latest_matching_evidence(spec)
          status = resolve_spec_status(spec, ev)
          eligible = status == 'verified' && tmpl.comparable? &&
                     ProductSpecifications::ComparisonEvidencePolicy::POLICIES.key?(tmpl.key)
          {
            key: tmpl.key, label: tmpl.label, product_type: tmpl.product_type,
            value_type: tmpl.value_type, value: spec.value,
            original_unit: spec.value_unit, normalized_unit: tmpl.unit,
            verification_status: status, measurement_condition: ev&.measurement_condition,
            comparison_eligible: eligible, ranking_eligible: false,
            evidence: ev ? serialize_evidence(ev, status) : nil
          }
        end
      end

      def latest_matching_evidence(spec)
        fp = ProductSpecificationEvidence.fingerprint(spec)
        records = spec.product_specification_evidences.select { |item| item.value_fingerprint == fp }
        records.max_by { |item| [item.verified_at || Time.at(0), item.observed_at || Time.at(0)] }
      end

      def resolve_spec_status(spec, evidence)
        return 'unverified' unless evidence
        return 'revoked' if evidence.verification_status == 'revoked' || evidence.revoked_at.present?
        return evidence.verification_status if %w[conflicted source_reported].include?(evidence.verification_status)
        return 'verified' if evidence.current_verified?

        spec.value.nil? ? 'unverified' : 'source_reported'
      end

      def serialize_evidence(evidence, status)
        {
          status: status,
          source_url: MediaUrl.allowed(evidence.source_url),
          source_locator: evidence.source_locator,
          document_revision: evidence.document_revision,
          measurement_condition: evidence.measurement_condition,
          observed_at: evidence.observed_at&.utc&.iso8601,
          verified_at: evidence.verified_at&.utc&.iso8601
        }
      end

      def serialize_variant(variant)
        {
          id: variant.id,
          sku: variant.sku.to_s.first(100),
          name: clean_text(variant.name, 160) || "Variante #{variant.id}",
          slug: Seo::ProductPath.slug(variant.id, variant.name),
          detail_url: detail_url(variant),
          relation_kind: 'sibling_model',
          distinguishing_specs: serialize_specs(variant).first(4)
        }
      end

      def active_offers(product)
        product.company_products.flat_map do |rel|
          next [] unless rel.status == 'active' && rel.company&.active_status?

          rel.product_offers.select { |o| o.status == 'active' }.map { |o| serialize_offer(o) }
        end
      end

      def serialize_offer(offer)
        {
          offer_id: offer.id,
          availability: 'declared',
          price: offer.price&.to_f,
          currency: offer.price ? 'BRL' : nil,
          stock: offer.stock,
          lead_time_days: offer.lead_time_days,
          installation_available: offer.installation_available,
          coverage: offer.coverage,
          commercial_terms: offer.commercial_terms
        }
      end

      def empty_offer
        {
          offer_id: nil, availability: 'unknown', price: nil, currency: nil,
          stock: nil, lead_time_days: nil, installation_available: nil,
          coverage: nil, commercial_terms: nil
        }
      end

      def active_categories(product)
        product.categories.select { |c| c.status == 'active' }.map do |cat|
          { id: cat.id, name: cat.name, slug: cat.seo_url }
        end
      end

      def detail_url(product)
        "#{ORIGIN}#{Seo::ProductPath.path(product.id, product.name)}"
      end

      def clean_text(value, limit)
        return nil if value.blank?

        ActionController::Base.helpers.strip_tags(value.to_s).strip.first(limit)
      end
    end
  end
end
