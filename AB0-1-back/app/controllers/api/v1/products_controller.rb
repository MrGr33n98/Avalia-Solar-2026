class Api::V1::ProductsController < Api::V1::BaseController
  before_action :set_product, only: %i[show update destroy reviews]

  def index
    include_specs = ActiveModel::Type::Boolean.new.cast(params[:include_specs])
    filtered_scope = ::Product.where(status: ::Product.statuses[:active])
    filtered_scope = apply_catalog_filters(filtered_scope)

    if (params.key?(:product_type) || params.key?(:specs)) && !technical_filters_enabled?
      return render json: { error: { code: 'TECHNICAL_FILTERS_DISABLED' } }, status: :service_unavailable
    end
    if technical_filters_enabled?
      filtered_scope = ProductSpecifications::FilterQuery.call(filtered_scope, family: params[:product_type], filters: params[:specs])
    end

    page = [params[:page].to_i, 1].max
    requested_per_page = params[:per_page].to_i
    per_page = requested_per_page.positive? ? [requested_per_page, 100].min : 12

    total       = filtered_scope.count
    total_pages = (total.to_f / per_page).ceil

    # Outer relation removes JOIN/DISTINCT constraints so PostgreSQL accepts logo-priority ORDER BY cleanly.
    ordered_scope = ::Product
                    .preload(
                      { company: { logo_attachment: :blob } },
                      :categories,
                      { brand: { logo_attachment: :blob } },
                      { company_products: [:product_offers, { company: { logo_attachment: :blob } }] },
                      { images_attachments: :blob }
                    )
                    .where(id: filtered_scope.select(:id))
    ordered_scope = ordered_scope.preload(product_specifications: :spec_template) if include_specs
    ordered_scope = apply_catalog_sort(ordered_scope)

    paginated = ordered_scope.limit(per_page).offset((page - 1) * per_page)

    prevent_localized_product_cache
    render json: {
      data: LocalizedContent::ProductPresenter.call(paginated, locale: params[:locale], include_specs: include_specs),
      meta: { total: total, page: page, per_page: per_page, total_pages: total_pages }
    }
  rescue ProductSpecifications::FilterQuery::InvalidFilter => e
    render json: { error: { code: 'INVALID_FILTER_VALUE', message: e.message } }, status: :unprocessable_entity
  rescue StandardError => e
    Rails.logger.error("Products error: #{e.message}")
    track_catalog_error(e, action: 'index')
    render json: { error: 'Erro interno no servidor' }, status: :internal_server_error
  end

  def show
    prevent_localized_product_cache
    render json: LocalizedContent::ProductPresenter.call([@product], locale: params[:locale], include_specs: true).first
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Produto nao encontrado' }, status: :not_found
  rescue StandardError => e
    Rails.logger.error("Products error: #{e.message}")
    render json: { error: 'Erro interno no servidor' }, status: :internal_server_error
  end

  def reviews
    limit = params[:limit].present? ? params[:limit].to_i : 6
    limit = 6 if limit <= 0

    category_id = params[:category_id].presence || @product.categories.limit(1).pick(:id)
    scope = Review.includes(:company, :user, review_criterion_scores: :rating_criterion)
                  .published
                  .where(company_id: @product.company_id)
                  .order(created_at: :desc)

    scoped_reviews = if category_id.present?
                       category_reviews = scope.where(category_id: category_id)
                       if category_reviews.exists?
                         category_reviews
                       else
                         general_reviews = scope.where(category_id: nil)
                         general_reviews.exists? ? general_reviews : scope
                       end
                     else
                       scope
                     end

    reviews = scoped_reviews.limit(limit)
    aggregate = product_review_aggregate(category_id)

    render json: {
      product_id: @product.id,
      company_id: @product.company_id,
      category_id: category_id,
      summary: aggregate,
      reviews: reviews.map { |review| serialize_product_review(review) }
    }
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Produto nao encontrado' }, status: :not_found
  rescue StandardError => e
    Rails.logger.error("[Products#reviews] #{e.message}")
    render json: { error: 'Erro ao carregar avaliacoes do produto' }, status: :internal_server_error
  end

  # Independent read-only contextual brand facets; legacy filters remain global.
  def brand_facets
    response.headers['Cache-Control'] = 'no-store'
    ids = parsed_brand_ids
    page = params.fetch(:page, '1').to_s
    size = params.fetch(:per_page, '30').to_s
    brand_query = params.fetch(:brand_q, '').to_s.strip
    allowed = %w[controller action format page per_page brand_q q category_id company_id brand_id supplier_verified supplier_min_rating price_min price_max featured locale product_type specs]
    invalid = (params.keys - allowed).any? || !ids || !page.match?(/\A[1-9]\d{0,5}\z/) ||
              !size.match?(/\A[1-9]\d{0,2}\z/) || size.to_i > 100 || brand_query.length > 160 ||
              params[:q].to_s.length > 160 ||
              %i[category_id company_id].any? { |key| params.key?(key) && !params[key].to_s.match?(/\A[1-9]\d{0,14}\z/) } ||
              %i[price_min price_max].any? { |key| params.key?(key) && !params[key].to_s.match?(/\A\d{1,12}(\.\d{1,4})?\z/) } ||
              (params.key?(:supplier_verified) && !%w[true false].include?(params[:supplier_verified].to_s)) ||
              (params.key?(:supplier_min_rating) && !%w[2 3 4 5].include?(params[:supplier_min_rating].to_s)) ||
              (params.key?(:featured) && !%w[true false].include?(params[:featured].to_s))
    return render json: { error: { code: 'INVALID_BRAND_FACET_QUERY' } }, status: :unprocessable_entity if invalid
    if (params.key?(:product_type) || params.key?(:specs)) && !technical_filters_enabled?
      return render json: { error: { code: 'TECHNICAL_FILTERS_DISABLED' } }, status: :service_unavailable
    end

    public_products = Product.where(status: Product.statuses[:active])
    context = apply_catalog_filters(public_products, exclude_brand: true)
    if technical_filters_enabled?
      context = ProductSpecifications::FilterQuery.call(context, family: params[:product_type], filters: params[:specs])
    end
    matching = Product.where(id: context.except(:order).reselect('products.id'))
    count_query = matching.where.not(brand_id: nil).group(:brand_id)
                          .select(:brand_id, 'COUNT(*) AS products_count')
    options = Brand.joins("INNER JOIN (#{count_query.to_sql}) brand_counts ON brand_counts.brand_id = brands.id")
    if brand_query.present?
      term = "%#{ActiveRecord::Base.sanitize_sql_like(brand_query)}%"
      options = options.where(<<~SQL.squish, term: term)
        unaccent(lower(brands.name)) LIKE unaccent(lower(:term))
        OR unaccent(lower(brands.slug)) LIKE unaccent(lower(:term))
        OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE(brands.aliases, '[]'::jsonb)) AS a
                   WHERE unaccent(lower(a)) LIKE unaccent(lower(:term)))
      SQL
    end
    total_brands = options.count
    page_records = options.select('brands.*, brand_counts.products_count AS contextual_count')
                          .order(Arel.sql('brand_counts.products_count DESC, LOWER(brands.name) ASC, brands.id ASC'))
                          .offset((page.to_i - 1) * size.to_i).limit(size.to_i).preload(logo_attachment: :blob).to_a
    selected_context = ids.empty? ? matching : matching.where(brand_id: ids)
    selected_counts = ids.empty? ? {} : selected_context.group(:brand_id).count
    public_brand_ids = public_products.where(brand_id: ids).distinct.pluck(:brand_id)
    selected_records = Brand.where(id: public_brand_ids).preload(logo_attachment: :blob)
    serialize = ->(brand, count) do
      { id: brand.id, name: brand.name, slug: brand.slug, initials: brand.initials,
        logo_url: brand.logo_url, products_count: count.to_i }
    end
    render json: {
      data: page_records.map { |brand| serialize.call(brand, brand.read_attribute(:contextual_count)) },
      selected: selected_records.map { |brand| serialize.call(brand, selected_counts.fetch(brand.id, 0)) },
      meta: { page: page.to_i, per_page: size.to_i, total_brands: total_brands,
              has_next_page: page.to_i * size.to_i < total_brands, context_total: selected_context.count }
    }
  rescue ProductSpecifications::FilterQuery::InvalidFilter => e
    render json: { error: { code: 'INVALID_FILTER_VALUE', message: e.message } }, status: :unprocessable_entity
  end

  # GET /api/v1/products/filters
  def filters
    active_products = Product.where(status: Product.statuses[:active])
    templates = SpecTemplate.filterable.order(product_type: :asc, seo_weight: :desc)
    if (params.key?(:product_type) || params.key?(:specs)) && !technical_filters_enabled?
      return render json: { error: { code: 'TECHNICAL_FILTERS_DISABLED' } }, status: :service_unavailable
    end
    if technical_filters_enabled? && (params.key?(:product_type) || params.key?(:specs))
      context = apply_catalog_filters(active_products)
      selected = ProductSpecifications::FilterQuery.call(context, family: params[:product_type], filters: params[:specs])
      facets = ProductSpecifications::FacetQuery.call(context, family: params[:product_type], filters: params[:specs])
      min_price, max_price = selected.pick(Arel.sql('MIN(products.price), MAX(products.price)'))
      response.headers['Cache-Control'] = 'no-store'
      return render json: {
        technical_filters_enabled: true,
        filters: facets,
        categories: product_categories_payload(active_products),
        companies: product_companies_payload(active_products),
        brands: product_brands_payload(active_products),
        price_range: { min: min_price, max: max_price },
        total: selected.distinct.count(:id)
      }
    end

    cache_key = unfiltered_filters_cache_key(active_products)
    cached_body = Rails.cache.fetch(cache_key, expires_in: 5.minutes) do
      build_unfiltered_filters_payload(active_products, templates)
    end
    expires_in 2.minutes, public: true
    render json: cached_body
  rescue ProductSpecifications::FilterQuery::InvalidFilter => e
    render json: { error: { code: 'INVALID_FILTER_VALUE', message: e.message } }, status: :unprocessable_entity
  rescue StandardError => e
    Rails.logger.error("[Products#filters] #{e.message}")
    track_catalog_error(e, action: 'filters')
    render json: { error: 'Erro ao carregar filtros' }, status: :internal_server_error
  end

  # GET /api/v1/products/compare?ids[]=1&ids[]=2
  def compare
    result = ProductComparisonService.call(params[:ids])
    render json: result.fetch(:body), status: result.fetch(:status)
  rescue StandardError => e
    Rails.logger.error("[Products#compare] #{e.message}")
    render json: { error: 'Erro ao comparar produtos' }, status: :internal_server_error
  end

  def create
    @product = Product.new(product_params)
    if @product.company_id.present?
      company = ::Company.find_by(id: @product.company_id)
      if company
        limit = company.max_products_limit
        if limit && company.products.count >= limit
          return render json: { error: 'Limite de produtos do plano atingido' }, status: :forbidden
        end
      end
    end

    if @product.save
      upsert_specs(@product)
      track_product_image_uploaded(@product, source: 'create') if product_image_upload_present?
      render json: @product.as_json(include_specs: true), status: :created
    else
      render json: { errors: @product.errors.full_messages }, status: :unprocessable_entity
    end
  end

  def update
    previous_status = @product.status
    if @product.update(product_params)
      upsert_specs(@product)
      track_product_update(@product)
      track_product_status_change(@product, previous_status) if previous_status != @product.status
      track_product_image_uploaded(@product, source: 'update') if product_image_upload_present?
      render json: @product.as_json(include_specs: true)
    else
      render json: { errors: @product.errors.full_messages }, status: :unprocessable_entity
    end
  end

  def destroy
    @product.destroy
    render json: { message: 'Produto excluido' }, status: :ok
  rescue ActiveRecord::RecordNotFound
    render json: { error: 'Produto nao encontrado' }, status: :not_found
  end

  private

  def parsed_brand_ids
    return [] if params[:brand_id].blank?

    ids = params[:brand_id].to_s.split(',', -1)
    return nil unless ids.length <= 50 && ids.all? { |id| id.match?(/\A[1-9]\d{0,14}\z/) }

    ids.map(&:to_i).uniq
  end

  def technical_filters_enabled?
    ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED'] == 'true'
  end

  def apply_catalog_sort(scope)
    case params[:sort]
    when 'price_asc'   then scope.order(price: :asc)
    when 'price_desc'  then scope.order(price: :desc)
    when 'name_asc'    then scope.order(name: :asc)
    when 'rating_desc' then scope.order(created_at: :desc)
    else
      scope.order(
        Arel.sql(
          'products.featured DESC, ' \
          "CASE WHEN EXISTS (SELECT 1 FROM active_storage_attachments asa " \
          "WHERE asa.record_type = 'Brand' AND asa.record_id = products.brand_id AND asa.name = 'logo') " \
          'THEN 0 ELSE 1 END ASC, ' \
          'products.created_at DESC, products.id DESC'
        )
      )
    end
  end

  def apply_catalog_filters(scope, exclude_brand: false)
    if params[:company_id].present?
      company_id = params[:company_id].to_i
      scope = scope.left_joins(:company_products)
                   .where('(company_products.company_id = :company_id AND company_products.status = :cp_active) OR products.company_id = :company_id',
                          company_id: company_id, cp_active: 'active')
                   .distinct
    end
    if !exclude_brand && params[:brand_id].present?
      ids = parsed_brand_ids
      return scope.none unless ids

      scope = scope.where(brand_id: ids)
    end
    if params[:supplier_verified] == 'true'
      scope = scope.where(company_id: Company.where(verified: true).select(:id))
    end
    if %w[2 3 4 5].include?(params[:supplier_min_rating].to_s)
      scope = scope.where(company_id: Company.where('rating_avg >= ?', params[:supplier_min_rating].to_i).select(:id))
    end
    scope = scope.where(featured: ActiveModel::Type::Boolean.new.cast(params[:featured])) if params.key?(:featured)
    scope = scope.where('products.price >= ?', params[:price_min].to_d) if params[:price_min].present?
    scope = scope.where('products.price <= ?', params[:price_max].to_d) if params[:price_max].present?

    if params[:q].present?
      scope = LocalizedContent::ProductSearch.apply(scope, query: params[:q], locale: params[:locale])
    end

    if params[:category_id].present?
      scope = scope.joins(:categories).where(categories: { id: params[:category_id] }).distinct
    end

    scope
  end

  def prevent_localized_product_cache
    return unless ENV['LOCALIZED_CONTENT_PRODUCT_API_ENABLED'] == 'true' &&
                  LocalizedContent::Registry::LOCALES.include?(params[:locale])

    response.headers['Cache-Control'] = 'no-store'
  end

  def set_product
    @product = Product.active_status
                      .preload(
                        { company: { logo_attachment: :blob } },
                        :categories,
                        { brand: { logo_attachment: :blob } },
                        { company_products: [:product_offers, { company: { logo_attachment: :blob } }] },
                        { images_attachments: :blob },
                        { product_specifications: :spec_template }
                      )
                      .find(params[:id])
  end

  def unfiltered_filters_cache_key(active_products)
    prod_max = active_products.maximum(:updated_at)&.to_i || 0
    prod_cnt = active_products.count
    tmpl_max = SpecTemplate.filterable.maximum(:updated_at)&.to_i || 0
    "products_filters_v2:t=#{technical_filters_enabled?}:pm=#{prod_max}:pc=#{prod_cnt}:tm=#{tmpl_max}"
  end

  def build_unfiltered_filters_payload(active_products, templates)
    template_list = templates.to_a
    options_map = batched_unfiltered_spec_options(template_list)
    payload = template_list.map do |tmpl|
      {
        key: tmpl.key, label: tmpl.label, type: tmpl.value_type, unit: tmpl.unit,
        product_type: tmpl.product_type, seo_weight: tmpl.seo_weight,
        options: options_map[tmpl.id]
      }
    end
    min_price, max_price = active_products.pick(Arel.sql('MIN(products.price), MAX(products.price)'))
    {
      technical_filters_enabled: technical_filters_enabled?,
      filters: payload,
      categories: product_categories_payload(active_products),
      companies: product_companies_payload(active_products),
      brands: product_brands_payload(active_products),
      price_range: { min: min_price&.to_f || 0, max: max_price&.to_f || 0 }
    }
  end

  def batched_unfiltered_spec_options(templates)
    active_status = Product.statuses[:active]
    base_specs = ProductSpecification.joins(:product).where(products: { status: active_status })

    string_map = batched_string_spec_options(base_specs, templates.select { |t| %w[enum string].include?(t.value_type) }.map(&:id))
    bool_map = batched_boolean_spec_options(base_specs, templates.select { |t| t.value_type == 'boolean' }.map(&:id))
    num_map = batched_numeric_spec_options(base_specs, templates.select(&:numeric?).map(&:id))

    templates.each_with_object({}) do |tmpl, acc|
      acc[tmpl.id] = case tmpl.value_type
                     when 'enum', 'string' then string_map.fetch(tmpl.id, [])
                     when 'boolean' then bool_map.fetch(tmpl.id, [])
                     when 'decimal', 'integer' then num_map.fetch(tmpl.id, { min: nil, max: nil })
                     end
    end
  end

  def batched_string_spec_options(base_specs, template_ids)
    return {} if template_ids.empty?

    rows = base_specs.where(spec_template_id: template_ids).where.not(value_string: [nil, ''])
                     .distinct.pluck(:spec_template_id, :value_string)
    rows.each_with_object({}) do |(tid, val), acc|
      list = (acc[tid] ||= [])
      list << val if list.length < 50
    end
  end

  def batched_boolean_spec_options(base_specs, template_ids)
    return {} if template_ids.empty?

    rows = base_specs.where(spec_template_id: template_ids).where.not(value_boolean: nil)
                     .distinct.pluck(:spec_template_id, :value_boolean)
    rows.each_with_object({}) do |(tid, val), acc|
      (acc[tid] ||= []) << val
    end.transform_values { |vals| [true, false].select { |v| vals.include?(v) } }
  end

  def batched_numeric_spec_options(base_specs, template_ids)
    return {} if template_ids.empty?

    base_specs.where(spec_template_id: template_ids).group(:spec_template_id)
              .pluck(:spec_template_id, Arel.sql('MIN(value_number)'), Arel.sql('MAX(value_number)'))
              .each_with_object({}) do |(tid, min_v, max_v), acc|
                acc[tid] = { min: min_v, max: max_v }
              end
  end

  def product_params
    params.require(:product).permit(
      :name, :description, :short_description, :price,
      :company_id, :sku, :stock, :status, :featured, :brand_id,
      :seo_title, :seo_description, :image, :image_url,
      category_ids: [],
      images: []
    )
  end

  def upsert_specs(product)
    payload = specs_payload
    return if payload.blank?

    ProductSpecifications::UpsertService.call(product: product, specs_payload: payload)
  rescue StandardError => e
    Rails.logger.error("[Products#upsert_specs] #{e.message}")
  end

  def specs_payload
    permitted = params.permit(specifications: [:key, :value, :value_number, :value_boolean, { value_json: {} }])
    permitted[:specifications] || []
  end

  def product_categories_payload(active_products)
    Category
      .joins(:products)
      .merge(active_products)
      .select('categories.id, categories.name, categories.seo_url, COUNT(products.id) AS products_count')
      .group('categories.id, categories.name, categories.seo_url')
      .order('categories.name ASC')
      .map do |category|
        {
          id: category.id,
          name: category.name,
          seo_url: category.seo_url,
          slug: category.seo_url,
          products_count: category.read_attribute(:products_count).to_i
        }
      end
  end

  def product_companies_payload(active_products)
    Company
      .joins(:products)
      .merge(active_products)
      .select('companies.id, companies.name, companies.slug, companies.city, companies.state, companies.verified, companies.rating_avg, companies.reviews_count, companies.rating_count, COUNT(products.id) AS products_count')
      .group('companies.id, companies.name, companies.slug, companies.city, companies.state, companies.verified, companies.rating_avg, companies.reviews_count, companies.rating_count')
      .order('companies.name ASC')
      .preload(logo_attachment: :blob)
      .map do |company|
        {
          id: company.id,
          name: company.name,
          slug: company.slug,
          logo_url: company.logo_url,
          city: company.city,
          state: company.state,
          verified: company.verified,
          rating_avg: company.rating_avg&.to_f,
          reviews_count: company.reviews_count,
          products_count: company.read_attribute(:products_count).to_i
        }
      end
  end

  def product_brands_payload(active_products)
    Brand
      .joins(:products)
      .merge(active_products)
      .select('brands.id, brands.name, brands.slug, COUNT(products.id) AS products_count')
      .group('brands.id, brands.name, brands.slug')
      .order('brands.name ASC')
      .preload(logo_attachment: :blob)
      .map do |brand|
        {
          id: brand.id,
          name: brand.name,
          slug: brand.slug,
          logo_url: brand.logo_url,
          initials: brand.initials,
          products_count: brand.read_attribute(:products_count).to_i
        }
      end
  end

  def product_image_upload_present?
    product_payload = params[:product]
    return false unless product_payload.respond_to?(:key?)

    product_payload.key?(:image) || product_payload.key?(:images) ||
      product_payload.key?('image') || product_payload.key?('images')
  end

  def track_product_update(product)
    track_product_event(product, 'product_updated')
  end

  def track_product_status_change(product, previous_status)
    track_product_event(
      product,
      'product_status_changed',
      previous_status: previous_status,
      status: product.status
    )
  end

  def track_product_image_uploaded(product, source:)
    track_product_event(product, 'product_image_uploaded', source: source, image_count: product.images.count)
  end

  def track_catalog_error(error, action:)
    Analytics::PostHogService.capture(
      'product_catalog_api_error',
      {
        source: 'api',
        action: action,
        error_class: error.class.name
      },
      distinct_id: 'products_catalog'
    )
  rescue StandardError => e
    Rails.logger.warn("[Products#track_catalog_error] #{e.message}")
  end

  def track_product_event(product, event_type, extra_metadata = {})
    Analytics::TrackEventService.call(
      company_id: product.company_id,
      event_type: event_type,
      metadata: {
        source: 'api',
        product_id: product.id,
        product_name: product.name,
        category_id: product.categories.first&.id,
        category_name: product.categories.first&.name,
        brand_id: product.brand_id,
        brand_name: product.brand&.name,
        company_id: product.company_id,
        company_name: product.company&.name,
        status: product.status,
        featured: product.featured?,
        price_available: product.price.to_f.positive?
      }.merge(extra_metadata)
    )
  rescue StandardError => e
    Rails.logger.warn("[Products#track_product_event] #{event_type}: #{e.message}")
  end

  def product_review_aggregate(category_id)
    return nil unless @product.company.present?

    aggregate_scope = @product.company.review_aggregates
    aggregate =
      if category_id.present?
        aggregate_scope.find_by(category_id: category_id) || aggregate_scope.find_by(category_id: nil)
      else
        aggregate_scope.find_by(category_id: nil)
      end

    return nil unless aggregate

    {
      average_rating: aggregate.average_rating.to_f,
      total_reviews: aggregate.total_reviews,
      scores_distribution: aggregate.scores_distribution || {},
      criteria_breakdown: aggregate.criteria_breakdown || {}
    }
  end

  def serialize_product_review(review)
    {
      id: review.id,
      rating: review.rating.to_f,
      comment: review.comment,
      headline: review.headline,
      pros: review.pros,
      cons: review.cons,
      buyer_tip: review.buyer_tip,
      verified: review.verified,
      featured: review.featured,
      project_type: review.project_type,
      installation_status: review.installation_status,
      estimated_power: review.estimated_power.to_f,
      created_at: review.created_at,
      reply: review.active_reply,
      replied_at: review.active_replied_at,
      project_context: review.project_context,
      would_recommend: review.metadata&.[]('would_recommend'),
      recommendation_reason: review.metadata&.[]('recommendation_reason'),
      useful_count: review.review_votes.where(vote_type: 'useful').count,
      unhelpful_count: review.review_votes.where(vote_type: 'unhelpful').count,
      photo_urls: review.photos.map { |photo| url_for(photo) },
      granular_scores: review.granular_scores_snapshot.presence || serialize_review_scores(review),
      user: {
        id: review.user_id,
        name: review.public_reviewer_name,
        avatar_url: review.user&.avatar_url
      },
      company: {
        id: review.company_id,
        name: review.company&.name,
        slug: review.company&.slug,
        logo_url: review.company&.logo_url
      }
    }
  end

  def serialize_review_scores(review)
    review.review_criterion_scores.map do |score|
      {
        id: score.id,
        score: score.score.to_f,
        not_applicable: score.not_applicable,
        rating_criterion_id: score.rating_criterion_id,
        title: score.title_snapshot || score.rating_criterion&.title,
        weight: score.weight_snapshot || score.rating_criterion&.weight
      }
    end
  end
end
