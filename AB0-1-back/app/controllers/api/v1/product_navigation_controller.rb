# frozen_string_literal: true

module Api
  module V1
    # GET /api/v1/products/navigation
    # Endpoint público e cacheável consumido pelo menu "Produtos" da navbar desktop.
    class ProductNavigationController < BaseController
      def show
        response.set_header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        render json: ProductNavigationQuery.call(brands_limit: params[:brands_limit])
      rescue StandardError => e
        Rails.logger.error("[ProductNavigation] #{e.class}: #{e.message}")
        render_error('Erro ao carregar navegação de produtos', :internal_server_error, code: 'PRODUCT_NAVIGATION_ERROR')
      end
    end
  end
end
