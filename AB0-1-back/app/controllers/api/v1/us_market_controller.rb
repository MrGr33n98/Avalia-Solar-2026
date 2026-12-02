# frozen_string_literal: true

module Api
  module V1
    class UsMarketController < BaseController
      before_action :require_directory

      def show
        render json: { data: Markets::UsDirectory.configuration, states: Markets::UsDirectory.states }
      end

      def companies
        state = params[:state]
        if state.present? && !(state.is_a?(String) && state.start_with?('US-') && Markets::UsDirectory.state_code(state))
          return render_error_response(message: 'Invalid US state', status: :unprocessable_entity, code: 'INVALID_MARKET_GEOGRAPHY')
        end

        scope = MarketCompanyPresence.published_us
        scope = scope.where(company_id: nil).or(scope.where(company_id: ::Company.active.select(:id))).includes(:company)
        scope = scope.where(state_code: state) if state.present?
        city = params[:city]
        if city.present?
          unless city.is_a?(String) && city.length <= 120 && state.present?
            return render_error_response(message: 'City requires a US state', status: :unprocessable_entity, code: 'INVALID_MARKET_GEOGRAPHY')
          end
          scope = scope.where('LOWER(market_company_presences.city) = ?', city.strip.downcase)
        end
        records = scope.order(:id).limit(51).to_a
        render json: { data: records.first(50).map { |p|
          { id: p.id, company_id: p.company_id, name: p.display_name, market: 'US', state: p.state_code, city: p.city }
        }, meta: { market: 'US', has_more: records.size > 50 } }
      end

      private

      def require_directory
        response.headers['Cache-Control'] = 'no-store'
        return if Markets::UsDirectory.enabled?

        render_error_response(message: 'US market unavailable', status: :not_found, code: 'MARKET_NOT_FOUND')
      end
    end
  end
end
