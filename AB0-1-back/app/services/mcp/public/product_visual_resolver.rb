# frozen_string_literal: true

module Mcp
  module Public
    # Resolve metadados visuais públicos com paridade ao SolarPanelVisualEngine (AB0-1-front),
    # mantendo estritamente `identity.image_url` apenas para fotos oficiais de SKU.
    class ProductVisualResolver
      CANONICAL_WEB_ORIGIN = 'https://www.avaliasolar.com.br'
      PANEL_CATEGORY_RE = /(pain[eé][il]|m[oó]dulo|solar\s*panel|pv\s*module)/i
      MANIFEST_PATH = Rails.root.join(
        '..', 'AB0-1-front', 'public', 'product-templates', 'solar-panel', 'manifest.json'
      )

      FALLBACK_TEMPLATES = {
        'flexible' => {
          path: '/product-templates/solar-panel/flexible.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar flexível (imagem ilustrativa)'
        },
        'bipv' => {
          path: '/product-templates/solar-panel/bipv.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar BIPV integrado à arquitetura (imagem ilustrativa)'
        },
        'bifacial' => {
          path: '/product-templates/solar-panel/bifacial.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar bifacial (imagem ilustrativa)'
        },
        'full-black' => {
          path: '/product-templates/solar-panel/full-black.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar Full Black (imagem ilustrativa)'
        },
        'thin-film' => {
          path: '/product-templates/solar-panel/thin-film.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar filme fino (imagem ilustrativa)'
        },
        'polycrystalline' => {
          path: '/product-templates/solar-panel/polycrystalline.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar policristalino (imagem ilustrativa)'
        },
        'monocrystalline' => {
          path: '/product-templates/solar-panel/monocrystalline.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar monocristalino (imagem ilustrativa)'
        },
        'generic' => {
          path: '/product-templates/solar-panel/generic.webp',
          label: 'Imagem ilustrativa',
          alt_pt_br: 'Painel solar fotovoltaico (imagem ilustrativa)'
        }
      }.freeze

      def self.templates
        @templates ||= load_templates
      end

      def self.load_templates
        return FALLBACK_TEMPLATES unless File.file?(MANIFEST_PATH)

        parsed = JSON.parse(File.read(MANIFEST_PATH))
        raw = parsed['templates']
        entries = raw.is_a?(Hash) ? raw.values : Array(raw)
        return FALLBACK_TEMPLATES if entries.empty?

        mapped = build_template_map(entries)
        mapped.presence || FALLBACK_TEMPLATES
      rescue StandardError
        FALLBACK_TEMPLATES
      end

      def self.build_template_map(entries)
        entries.each_with_object({}) do |item, acc|
          key = item['key'].to_s
          next if key.empty?

          acc[key] = {
            path: item['path'].to_s,
            label: item['label'].to_s.presence || 'Imagem ilustrativa',
            alt_pt_br: item['alt_pt_br'].to_s.presence || FALLBACK_TEMPLATES.dig(key, :alt_pt_br).to_s
          }
        end
      end

      def self.web_origin
        raw = ENV['MCP_WEB_ORIGIN'].to_s.strip
        return CANONICAL_WEB_ORIGIN if raw.empty?

        uri = URI.parse(raw)
        return CANONICAL_WEB_ORIGIN unless uri.is_a?(URI::HTTPS) && uri.host.present? && uri.userinfo.nil?

        uri.port == 443 ? "https://#{uri.host}" : "https://#{uri.host}:#{uri.port}"
      rescue URI::InvalidURIError
        CANONICAL_WEB_ORIGIN
      end

      def self.resolve(product, family_key: nil)
        new(product, family_key: family_key).resolve
      end

      def initialize(product, family_key: nil)
        @product = product
        @family_key = family_key || detect_family_key
      end

      def resolve
        diagnosis = MediaUrl.diagnose(@product.image_url)
        official = official_result(diagnosis)
        return official if official

        db_template = db_template_result(diagnosis)
        return db_template if db_template

        return resolve_panel_result(diagnosis[:status]) if solar_panel_product?

        empty_result(diagnosis[:status])
      end

      def solar_panel_product?
        return true if @family_key == 'solar.painel'
        return false if explicitly_non_panel_family?

        category_tokens = active_categories.flat_map { |cat| [cat.name, cat.seo_url] }
                                           .filter_map { |val| val.to_s.strip.presence }
        return false unless category_tokens.any? { |label| PANEL_CATEGORY_RE.match?(label) }

        joined = category_tokens.join(' ')
        !(/\bkit\b/i.match?(joined) && !/pain[eé][il]/i.match?(joined))
      end

      def resolve_solar_panel_template
        flags = extract_classification_flags
        primary_panel_match(flags) || material_panel_match(flags) || architecture_fallback(flags[:evidence])
      end

      private

      def official_result(diagnosis)
        return nil unless diagnosis[:status] == 'allowed'

        official_src = MediaUrl.official_allowed(diagnosis[:allowed_url])
        return nil unless official_src

        {
          image_url: official_src,
          visual: {
            kind: 'official', src: official_src, is_illustrative: false,
            label: 'Imagem oficial do catálogo', template_key: nil,
            alt: clean_product_name, reason: 'official_sku_media', image_status: 'official'
          }
        }
      end

      def db_template_result(diagnosis)
        key = diagnosis[:template_key]
        return nil unless diagnosis[:status] == 'illustrative_template' && key
        return nil unless self.class.templates.key?(key) && !explicitly_non_panel_family?

        build_illustrative_result(
          template_key: key, reason: 'db_illustrative_template', image_status: 'illustrative_template'
        )
      end

      def resolve_panel_result(image_status)
        matched = resolve_solar_panel_template
        build_illustrative_result(
          template_key: matched[:key], reason: matched[:reason], image_status: image_status
        )
      end

      def empty_result(image_status)
        {
          image_url: nil,
          visual: {
            kind: 'none', src: nil, is_illustrative: false,
            label: 'Sem imagem oficial', template_key: nil,
            alt: clean_product_name, reason: image_status, image_status: image_status
          }
        }
      end

      def extract_classification_flags
        specs_map = collect_specs_map
        cell_raw = normalize_tokens(specs_map['cell_material'] || specs_map['tipo_celula']).downcase
        evidence = build_evidence_text(specs_map, cell_raw)
        model_text = @product.name.to_s.downcase

        {
          evidence: evidence, model_text: model_text, cell_raw: cell_raw,
          bifacial_spec: specs_map['bifacial'] == true,
          thin_film: thin_film_match?(cell_raw, evidence),
          poly: poly_match?(cell_raw, evidence),
          mono: mono_match?(cell_raw, evidence)
        }
      end

      def build_evidence_text(specs_map, cell_raw)
        form = normalize_tokens(specs_map['form_factors']).downcase
        construction = normalize_tokens(
          specs_map['construction'] || specs_map['frame_color'] || specs_map['appearance']
        ).downcase
        tech = normalize_tokens(specs_map['technology'] || specs_map['tecnologia']).downcase
        [form, cell_raw, construction, tech].join(' ')
      end

      def primary_panel_match(flags)
        ev = flags[:evidence]
        model = flags[:model_text]
        if matches_both?(ev, model, /\bflexible\b|\bflex[ií]vel\b/)
          return { key: 'flexible', reason: 'physical:flexible' }
        end
        return { key: 'bipv', reason: 'physical:bipv' } if matches_both?(ev, model, /\bbipv\b/)
        if flags[:bifacial_spec] || matches_both?(ev, model, /\bbifacial\b/)
          return { key: 'bifacial', reason: 'physical:bifacial' }
        end
        if matches_both?(ev, model, /\bfull[\s_-]*black\b|\ball[\s_-]*black\b/)
          return { key: 'full-black', reason: 'physical:full_black' }
        end

        nil
      end

      def material_panel_match(flags)
        matches = [flags[:thin_film], flags[:poly], flags[:mono]].count(true)
        return { key: 'generic', reason: 'fallback:conflicting_cell_material' } if matches > 1
        return { key: 'thin-film', reason: 'physical:thin_film' } if flags[:thin_film]
        return { key: 'polycrystalline', reason: 'physical:polycrystalline' } if flags[:poly]
        return { key: 'monocrystalline', reason: 'physical:monocrystalline' } if flags[:mono]

        nil
      end

      def architecture_fallback(evidence)
        arch_re = /\b(topcon|hjt|perc|n[\s_-]*type|p[\s_-]*type|back[\s_-]*contact|ibc|abc|hpbc)\b/
        return { key: 'generic', reason: 'fallback:architecture_or_substrate_only' } if arch_re.match?(evidence)

        { key: 'generic', reason: 'fallback:unknown_physical_construction' }
      end

      def matches_both?(evidence, model_text, regex)
        regex.match?(evidence) || regex.match?(model_text)
      end

      def thin_film_match?(cell_raw, evidence)
        cell_raw == 'thin_film' ||
          /\bthin[\s_-]*film\b|\bfilme[\s_-]*fino\b|\bcdte\b|\bcigs\b|\ba-si\b|\bamorphous\b/.match?(evidence)
      end

      def poly_match?(cell_raw, evidence)
        cell_raw == 'polycrystalline' ||
          /\bpolycrystalline\b|\bpolicristalin[oa]\b|\bmulti[\s_-]*crystalline\b/.match?(evidence)
      end

      def mono_match?(cell_raw, evidence)
        cell_raw == 'monocrystalline' || /\bmonocrystalline\b|\bmonocristalin[oa]\b/.match?(evidence)
      end

      def detect_family_key
        @product.product_specifications.filter_map { |s| s.spec_template&.product_type }.first
      end

      def explicitly_non_panel_family?
        @family_key.present? && @family_key != 'solar.painel'
      end

      def active_categories
        @product.categories.select { |c| c.status == 'active' }
      end

      def collect_specs_map
        @product.product_specifications.each_with_object({}) do |spec, acc|
          key = spec.spec_template&.key.to_s.downcase
          acc[key] = spec.value unless key.empty?
        end
      end

      def normalize_tokens(value)
        case value
        when Array then value.map(&:to_s).join(' ')
        when String then value
        else ''
        end
      end

      def clean_product_name
        stripped = ActionController::Base.helpers.strip_tags(@product.name.to_s).strip
        stripped.present? ? stripped.first(160) : "Produto #{@product.id}"
      end

      def build_illustrative_result(template_key:, reason:, image_status:)
        meta = self.class.templates.fetch(template_key)
        {
          image_url: nil,
          visual: {
            kind: 'illustrative', src: "#{self.class.web_origin}#{meta[:path]}",
            is_illustrative: true, label: meta[:label], template_key: template_key,
            alt: "#{clean_product_name} — #{meta[:alt_pt_br]}",
            reason: reason, image_status: image_status
          }
        }
      end
    end
  end
end
