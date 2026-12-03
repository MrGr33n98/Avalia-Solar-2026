# frozen_string_literal: true

module MissionControl
  # Closed registry: never resolve arbitrary model, field, method or operation from input.
  # Each operation has a department, exact input shape, risk tier and a narrow business transition.
  class TypedAdapters
    class Invalid < StandardError; end

    LEGACY_REGISTRY = {
      'company.update_seo_title' => ['Company', 'company_id', 'seo_title', 'companies', :seo_title],
      'product.update_seo_title' => ['Product', 'product_id', 'seo_title', 'products', :seo_title],
      'category.update_seo_title' => ['Category', 'category_id', 'seo_title', 'categories', :seo_title],
      'article.update_seo_title' => ['Article', 'article_id', 'seo_title', 'content', :seo_title],
      'review.request_analysis' => ['Review', 'review_id', 'status', 'reviews', :review_analysis],
      'chat_lead.qualify' => ['ChatLead', 'chat_lead_id', 'sales_status', 'crm', :qualify],
      'company_service.update_description' => ['CompanyService', 'company_service_id', 'description', 'companies', :description],
      'brand.update_name' => ['Brand', 'brand_id', 'name', 'products', :name],
      'knowledge_article.update_draft_title' => ['KnowledgeArticle', 'knowledge_article_id', 'title', 'content', :draft_title],
      'company.update_seo_description' => ['Company', 'company_id', 'seo_description', 'companies', :seo_description],
      'product.update_seo_description' => ['Product', 'product_id', 'seo_description', 'products', :seo_description],
      'category.update_seo_description' => ['Category', 'category_id', 'seo_description', 'categories', :seo_description],
      'article.update_seo_description' => ['Article', 'article_id', 'seo_description', 'content', :seo_description],
      'product.update_name' => ['Product', 'product_id', 'name', 'products', :name],
      'company_service.update_name' => ['CompanyService', 'company_service_id', 'name', 'companies', :name],
      'knowledge_article.update_draft_content' => ['KnowledgeArticle', 'knowledge_article_id', 'content', 'content', :draft_content],
      'chat_lead.mark_contacted' => ['ChatLead', 'chat_lead_id', 'sales_status', 'crm', :contacted]
    }.transform_values(&:freeze).freeze

    REGISTRY = LEGACY_REGISTRY

    def self.supported?(operation)
      Adapters::Catalog::OPERATIONS.key?(operation.to_s)
    end

    def self.spec(operation)
      Adapters::Catalog.fetch(operation)
    end

    def self.definition(operation)
      return LEGACY_REGISTRY[operation] if LEGACY_REGISTRY.key?(operation)

      entry = spec(operation)
      [entry[:model_name], entry[:id_key], entry[:schema].keys.first&.to_s, entry[:department], entry[:handler]]
    end

    def self.model(operation)
      Adapters::Catalog.model_class(operation)
    end

    def self.validate_input!(input)
      raise Invalid unless input.is_a?(Hash) && input['operation'].is_a?(String)

      operation = input['operation']
      if LEGACY_REGISTRY.key?(operation)
        return validate_legacy_input!(input)
      end

      entry = spec(operation)
      raise Invalid if RiskPolicy.blocked?(entry[:risk_tier])

      Adapters::SchemaValidator.validate!(entry, input)
    rescue Adapters::SchemaValidator::Invalid
      raise Invalid
    end

    def self.validate_legacy_input!(input)
      _, id_key, field, _, kind = LEGACY_REGISTRY.fetch(input['operation']) { raise Invalid }
      id = input[id_key]
      value = input[field]
      raise Invalid unless input.keys.sort == ['operation', id_key, field].sort &&
                           id.is_a?(Integer) && id.positive? && id <= 9_223_372_036_854_775_807

      max = { seo_title: 70, seo_description: 160, description: 2000, name: 120, draft_title: 120,
              draft_content: 4000, review_analysis: 20, qualify: 20, contacted: 20 }.fetch(kind)
      raise Invalid unless value.is_a?(String) && value.valid_encoding? && value == value.strip &&
                           value.length.between?(1, max) && !value.match?(/[[:cntrl:]<>\p{Cf}]/)
      raise Invalid if kind == :review_analysis && value != 'in_analysis'
      raise Invalid if kind == :qualify && value != 'qualified'
      raise Invalid if kind == :contacted && value != 'contacted'

      input
    end

    def self.changes(record, input)
      operation = input.fetch('operation')
      return legacy_changes(record, input) if LEGACY_REGISTRY.key?(operation)

      entry = spec(operation)
      case entry[:handler]
      when :companies then Adapters::Handlers::CompaniesHandler.preview(operation, record, input)
      when :catalog then Adapters::Handlers::CatalogHandler.preview(operation, record, input)
      when :moderation then Adapters::Handlers::ModerationContentHandler.preview(operation, record, input)
      when :ecosystem then Adapters::Handlers::CRMEcosystemHandler.preview(operation, record, input)
      when :auxiliary then Adapters::Handlers::AuxiliaryHandler.preview(operation, record, input)
      else raise Invalid
      end
    end

    def self.legacy_changes(record, input)
      _, _, field, _, kind = LEGACY_REGISTRY.fetch(input.fetch('operation'))
      value = input.fetch(field)
      case kind
      when :seo_title
        candidate = record.dup
        candidate.seo_title = value
        value = candidate.display_seo_title
        candidate.seo_title = value
        raise Invalid if value.blank? || candidate.display_seo_title != value
      when :seo_description
        candidate = record.dup
        candidate.seo_description = value
        value = candidate.display_seo_description
        candidate.seo_description = value
        raise Invalid if value.blank? || candidate.display_seo_description != value
      when :review_analysis
        raise Invalid unless record.status == 'pending'
      when :qualify
        raise Invalid unless record.sales_status == 'new' && record.consent_given?
      when :contacted
        raise Invalid unless record.sales_status == 'qualified' && record.consent_given?
      when :draft_title, :draft_content
        raise Invalid unless record.status == 'draft'
      end

      fields = [field]
      fields << 'meta_title' if kind == :seo_title && record.has_attribute?('meta_title')
      fields << 'meta_description' if kind == :seo_description && record.has_attribute?('meta_description')
      changes = fields.filter_map do |name|
        before = record.read_attribute(name)
        { 'field' => name, 'before' => before, 'after' => value } unless before == value
      end
      raise Invalid if changes.empty?

      changes
    end

    def self.record(operation, id, lock: false)
      return nil if spec(operation)[:id_key].nil?

      scope = lock ? model(operation).lock : model(operation)
      scope.find(id)
    end

    def self.apply!(record, input, planned, admin:)
      operation = input.fetch('operation')
      if LEGACY_REGISTRY.key?(operation)
        return apply_legacy!(record, input, planned, admin: admin)
      end

      entry = spec(operation)
      case entry[:handler]
      when :companies then Adapters::Handlers::CompaniesHandler.apply!(operation, record, input, planned, admin: admin)
      when :catalog then Adapters::Handlers::CatalogHandler.apply!(operation, record, input, planned, admin: admin)
      when :moderation then Adapters::Handlers::ModerationContentHandler.apply!(operation, record, input, planned, admin: admin)
      when :ecosystem then Adapters::Handlers::CRMEcosystemHandler.apply!(operation, record, input, planned, admin: admin)
      when :auxiliary then Adapters::Handlers::AuxiliaryHandler.apply!(operation, record, input, planned, admin: admin)
      else raise Invalid
      end
    end

    def self.apply_legacy!(record, input, planned, admin:)
      operation = input.fetch('operation')
      raise Invalid unless legacy_changes(record, input) == planned

      expected = planned.to_h { |change| [change.fetch('field'), change.fetch('after')] }
      record.assign_attributes(expected)
      raise Invalid unless record.valid? && record.changes_to_save.keys.sort == expected.keys.sort &&
                           expected.all? { |name, value| record.read_attribute(name) == value }

      if %w[chat_lead.qualify chat_lead.mark_contacted].include?(operation)
        record.reload
        record.change_status!(expected.fetch('sales_status'), performed_by: admin, notes: 'Mission Control: approved status transition')
      else
        record.save!
      end

      raise Invalid unless (record.saved_changes.keys - expected.keys - %w[updated_at lock_version]).empty?

      record.reload
      raise Invalid unless expected.all? { |name, value| record.read_attribute(name) == value }
      record
    end
  end
end
