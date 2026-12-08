module Api
  module V1
    class SavedProductComparisonsController < BaseController
      before_action :authenticate_api_user
      before_action :prevent_private_cache
      before_action :require_comparison_saves

      def index
        records = owner_scope.order(created_at: :desc, id: :desc).page(page_param).per([per_page_param.to_i, 50].min)
        ids = records.flat_map(&:product_ids).uniq
        public_ids = public_products.where(id: ids).pluck(:id)
        render json: {
          data: records.map { |record| payload(record, public_ids) },
          meta: { total: records.total_count, total_pages: records.total_pages, page: records.current_page }
        }
      end

      def create
        ids = SavedProductComparison.parse_ids(params[:product_ids])
        return render_error('Seleção inválida.', :unprocessable_entity, code: 'INVALID_PRODUCT_COMPARISON') unless ids
        available = public_products.where(id: ids).pluck(:id)
        return render_error('Produto indisponível.', :not_found, code: 'PRODUCT_UNAVAILABLE') unless available.size == ids.size

        fingerprint = SavedProductComparison.fingerprint_for(ids)
        record = owner_scope.find_or_create_by!(fingerprint: fingerprint) { |item| item.product_ids = ids }
        render json: payload(record, available), status: :ok
      rescue ActiveRecord::RecordNotUnique
        record = owner_scope.find_by!(fingerprint: fingerprint)
        render json: payload(record, available), status: :ok
      end

      def destroy
        owner_scope.find(params[:id]).destroy!
        head :no_content
      end

      private

      def owner_scope
        SavedProductComparison.where(user_id: current_user.id)
      end

      def public_products
        active = ::Product.active_status
        active.where(company_id: nil).or(active.where(company_id: ::Company.active_status.select(:id)))
      end

      def payload(record, public_ids)
        ids = record.product_ids.select { |id| public_ids.include?(id) }
        { id: record.id, product_ids: ids, unavailable_count: record.product_ids.size - ids.size, created_at: record.created_at }
      end

      def prevent_private_cache
        response.headers['Cache-Control'] = 'private, no-store'
      end

      def require_comparison_saves
        return if ENV['PRODUCT_COMPARISON_SAVES_ENABLED'] == 'true'

        render_error('Comparações salvas indisponíveis.', :service_unavailable, code: 'COMPARISON_SAVES_DISABLED')
      end
    end
  end
end
