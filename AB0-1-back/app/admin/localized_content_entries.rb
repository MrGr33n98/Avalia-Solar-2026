# frozen_string_literal: true

ActiveAdmin.register LocalizedContentEntry do
  menu label: 'Traduções', if: proc { ENV['LOCALIZED_CONTENT_ADMIN_ENABLED'] == 'true' }
  actions :index, :show, :edit, :update
  permit_params :translated_text
  scope :all, default: true
  scope('Rascunhos') { |entries| entries.where(status: 'draft') }
  scope('Publicadas') { |entries| entries.where(status: 'published') }
  scope('Revogadas') { |entries| entries.where(status: 'revoked') }
  config.batch_actions = false

  controller do
    before_action do
      head :not_found unless ENV['LOCALIZED_CONTENT_ADMIN_ENABLED'] == 'true'
    end

    def update
      authorize! :update, resource
      text = params.require(:localized_content_entry).permit(:translated_text).fetch(:translated_text)
      LocalizedContent::Workflow.revise!(
        resource, text: text, reviewer: "admin:#{current_admin_user.id}",
        expected_digest: params[:expected_text_digest]
      )
      redirect_to resource_path, notice: 'Rascunho atualizado. Aprovação ainda necessária.'
    rescue ArgumentError, ActiveRecord::RecordNotFound => e
      redirect_to resource_path, alert: e.message
    end
  end

  form do |f|
    f.semantic_errors
    f.inputs 'Rascunho de tradução' do
      f.input :translated_text, as: :text
      input type: 'hidden', name: 'expected_text_digest',
            value: LocalizedContent::Registry.digest(f.object.translated_text)
    end
    f.actions
  end

  filter :entity_type, as: :select, collection: LocalizedContent::Registry::FIELDS.keys
  filter :entity_id
  filter :locale, as: :select, collection: LocalizedContent::Registry::LOCALES
  filter :status, as: :select, collection: %w[draft published revoked]

  sidebar 'Localization Center', only: :index do
    # Uses the existing authenticated and authorized translation index.
    filters = params[:q]
    filters = {} unless filters.is_a?(ActionController::Parameters) || filters.is_a?(Hash)
    type = filters[:entity_type_eq]
    locale = filters[:locale_eq]
    type = 'Product' unless LocalizedContent::Registry::FIELDS.key?(type)
    locale = 'en' unless LocalizedContent::Registry::LOCALES.include?(locale)
    inventory = LocalizedContent::Operations.inventory(type: type, locale: locale, limit: 25)
    readiness = LocalizedContent::Operations.readiness

    h4 "Amostra: #{type} / #{locale}"
    para 'Primeiros 25 registros elegíveis por escopo. Não representa a cobertura integral.'
    para "Registros examinados: #{inventory[:records_scanned]}"
    para "Campos elegíveis: #{inventory[:eligible_fields]}"
    para "Cobertura na amostra: #{inventory[:coverage_pct].nil? ? 'Não aplicável' : "#{inventory[:coverage_pct]}%"}"
    inventory[:counts].each do |state, count|
      para "#{state}: #{count}"
    end
    h4 'Prontidão de geração'
    para(readiness[:generation_budget_ready] ? 'Orçamento configurado e disponível' : 'Geração não pronta')
    readiness[:blockers].each { |blocker| para blocker }
    para "Tentativas UTC hoje: #{readiness[:daily_attempts]} / #{readiness[:daily_attempt_limit]}"
    para "Reservas UTC hoje (milionésimos de USD): #{readiness[:daily_reserved_usd_micros]}"
    para "Reservas no mês (milionésimos de USD): #{readiness[:monthly_reserved_usd_micros]}"
    para 'Reservas não equivalem à fatura do provedor.'
  end

  index do
    id_column
    column :entity_type
    column :entity_id
    column :field
    column :locale
    column :status
    column :provider
    actions
  end

  show do
    attributes_table do
      row :entity_type
      row :entity_id
      row :field
      row :locale
      row :status
      row :source_digest
      row :translated_text
      row :provider
      row :reviewed_by
      row :reviewed_at
      row('Origem atual') do |entry|
        original = LocalizedContent::Registry.scope(entry.entity_type).find_by(id: entry.entity_id)
        original ? LocalizedContent::Registry.source(original, entry.field) : 'Origem indisponível'
      end
    end
    panel 'Histórico de operações (últimas 25)' do
      table_for LocalizedContentEvent.where(localized_content_entry_id: resource.id).order(id: :desc).limit(25) do
        column :created_at
        column :action
        column :actor
        column :reason
        column :before_status
        column :after_status
      end
    end
  end

  member_action :publish, method: :post do
    authorize! :publish, resource
    digest = params[:expected_text_digest].to_s
    raise ArgumentError, 'Reabra a tradução antes de publicar' if digest.blank?
    LocalizedContent::Workflow.publish!(resource, reviewer: "admin:#{current_admin_user.id}", expected_text_digest: digest)
    redirect_to resource_path, notice: 'Tradução publicada.'
  rescue ArgumentError, ActiveRecord::RecordNotFound => e
    redirect_to resource_path, alert: e.message
  end

  member_action :revoke, method: :post do
    authorize! :revoke, resource
    digest = params[:expected_text_digest].to_s
    raise ArgumentError, 'Reabra a tradução antes de revogar' if digest.blank?
    LocalizedContent::Workflow.revoke!(resource, reviewer: "admin:#{current_admin_user.id}", expected_text_digest: digest)
    redirect_to resource_path, notice: 'Tradução revogada.'
  rescue ArgumentError => e
    redirect_to resource_path, alert: e.message
  end

  action_item :publish, only: :show, if: proc { resource.status == 'draft' && authorized?(:publish, resource) } do
    link_to 'Publicar tradução', publish_admin_localized_content_entry_path(resource, expected_text_digest: LocalizedContent::Registry.digest(resource.translated_text)), method: :post
  end

  action_item :revoke, only: :show, if: proc { resource.status == 'published' && authorized?(:revoke, resource) } do
    link_to 'Revogar tradução', revoke_admin_localized_content_entry_path(resource, expected_text_digest: LocalizedContent::Registry.digest(resource.translated_text)), method: :post
  end
end
