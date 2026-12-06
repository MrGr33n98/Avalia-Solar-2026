# frozen_string_literal: true

ActiveAdmin.register MarketCompanyPresence do
  menu label: 'US Market Presence', parent: 'Catalog', if: proc { ENV['US_MARKET_DIRECTORY_ENABLED'] == 'true' }
  actions :index, :show, :new, :create, :edit, :update
  permit_params :company_id, :business_name, :business_slug, :state_code, :city, :evidence_url, :status

  controller do
    before_action :require_us_market_admin

    private

    def require_us_market_admin
      head :not_found unless ENV['US_MARKET_DIRECTORY_ENABLED'] == 'true'
    end
  end

  filter :company_id
  filter :state_code
  filter :status

  index do
    id_column
    column('Business') { |presence| presence.display_name }
    column :company
    column :state_code
    column :city
    column :status
    column :updated_at
    actions
  end

  form do |f|
    f.semantic_errors
    f.inputs do
      if f.object.new_record?
        f.input :company_id, hint: 'Optional: link an existing global company; leave blank for a native US business'
        f.input :business_slug, hint: 'Optional native identity; generated from name if blank'
      end
      f.input :business_name, hint: 'Required for a native US business'
      f.input :state_code, as: :select, collection: Markets::UsDirectory.states.map { |state| [state[:name], state[:code]] }
      f.input :city
      f.input :evidence_url, hint: 'Public HTTPS evidence of actual US commercial presence'
      f.input :status, as: :select, collection: %w[draft published suspended]
    end
    f.actions
  end
end
