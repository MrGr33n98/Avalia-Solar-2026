# frozen_string_literal: true

ActiveAdmin.register MarketCompanyPresence do
  menu label: 'US Market Presence', parent: 'Catalog', if: proc { ENV['US_MARKET_DIRECTORY_ENABLED'] == 'true' }
  actions :index, :show, :new, :create, :edit, :update
  permit_params :company_id, :state_code, :city, :evidence_url, :status

  controller do
    before_action :require_us_market_admin

    def create
      params[:market_company_presence][:market_code] = 'US'
      super
    end

    def build_new_resource
      super.tap { |resource| resource.market_code = 'US' }
    end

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
      f.input :company_id
      f.input :state_code, as: :select, collection: Markets::UsDirectory.states.map { |state| [state[:name], state[:code]] }
      f.input :city
      f.input :evidence_url, hint: 'Public HTTPS evidence of actual US commercial presence'
      f.input :status, as: :select, collection: %w[draft published suspended]
    end
    f.actions
  end
end
