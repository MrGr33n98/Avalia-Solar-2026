# app/controllers/api/v1/companies_controller.rb
module Api
  module V1
    class CompaniesController < BaseController
      include Paginatable # TASK-017: Enable pagination

      before_action :set_company,
                    only: %i[show update destroy analytics_historical analytics_reviews analytics_competitors analytics_traffic categories catalog
                             catalog_showcase service_detail feature_access social_proof views_count track_view]
      before_action :ensure_publicly_accessible_company!,
                    only: %i[
                      show categories catalog catalog_showcase service_detail
                      social_proof views_count track_view
                    ]
      before_action :authenticate_api_user,
                    only: %i[update destroy request_admin_access analytics_historical analytics_reviews analytics_competitors
                             analytics_traffic mine]
      before_action :authorize_company_update!, only: %i[update destroy request_admin_access]
      before_action :authorize_company_scope!,
                    only: %i[analytics_historical analytics_reviews analytics_competitors analytics_traffic]

      # GET /api/v1/companies
      def index
        Rails.logger.info('Starting companies#index')

        mine_requested = ActiveModel::Type::Boolean.new.cast(params[:mine])
        if mine_requested && authenticate_api_user == false
          return
        end

        # Generate cache key based on filters
        cache_key = generate_cache_key(params)

        # Analytics: Assíncrono para não impactar performance do index
        Analytics::EventPublisher.publish(
          'company_searched',
          params.permit(:q, :state, :city, :category_id, :status).to_h,
          user_id: current_user&.id
        )

        # Use Rails.cache with versioned keys
        result = Rails.cache.fetch(cache_key, expires_in: cache_ttl_for_params(params)) do
          fetch_companies_data
        end

        if mine_requested
          response.headers['Cache-Control'] = 'private, no-store, max-age=0'
          render json: result
        else
          expires_in 5.minutes, public: true, stale_while_revalidate: 1.day
          render json: result if stale?(etag: cache_key, public: true)
        end
      rescue StandardError => e
        Rails.logger.error("Error in companies#index: #{e.message}")
        render json: { error: 'Internal server error' }, status: :internal_server_error
      end

      # GET /api/v1/companies/featured
      def featured
        cache_key = "companies_featured_v4:#{::Company.companies_list_cache_version}"
        companies_json = Rails.cache.fetch(cache_key, expires_in: 1.hour) do
          companies = ::Company.active
                               .where(featured: true)
                               .select(::Companies::CompanySearchQuery.card_select_columns)
                               .includes(
                                 :categories,
                                 :primary_category,
                                 :plan,
                                 :global_review_aggregate,
                                 billing_company_subscriptions: :plan,
                                 logo_attachment: :blob,
                                 badges: { image_attachment: :blob }
                               )
                               .limit(10)
                               .to_a
          companies.map { |company| CompanyCardSerializer.new(company).as_json }
        end

        expires_in 10.minutes, public: true, stale_while_revalidate: 1.day
        return unless stale?(etag: cache_key, public: true)

        render json: companies_json
      end

      # GET /api/v1/companies/count
      def count
        count_params = sanitized_index_query_params.except(:page, :per_page, :limit, :offset, :fields)
        cache_payload = count_params.sort.to_h.to_json
        cache_key = "companies:count:v2:#{::Company.companies_list_cache_version}:#{Digest::MD5.hexdigest(cache_payload)}"
        count_val = Rails.cache.fetch(cache_key, expires_in: 5.minutes) do
          ::Companies::CompanySearchQuery.count_matching(count_params)
        end

        if admin_requester?
          response.headers['Cache-Control'] = 'private, no-store, max-age=0'
        else
          expires_in 5.minutes, public: true, stale_while_revalidate: 1.day
        end
        render json: { count: count_val }
      rescue StandardError => e
        Rails.logger.error("Error in companies#count: #{e.message}")
        render json: { error: 'Internal server error' }, status: :internal_server_error
      end

      # GET /api/v1/companies/mine
      def mine
        # Use a relation directly to avoid loading everything into memory at once
        companies_scope = current_user.active_member_companies.includes(:categories, :plan)

        if params[:q].present?
          term = params[:q].to_s.strip
          companies_scope = companies_scope.where(
            'LOWER(companies.name) LIKE LOWER(:q) OR LOWER(companies.city) LIKE LOWER(:q)', q: "%#{term}%"
          )
        end

        # Cache for 5 minutes as requested, handle cache failures gracefully
        cache_key = "user_#{current_user.id}_companies_mine_#{Digest::SHA1.hexdigest(params[:q].to_s)}"

        begin
          companies_data = Rails.cache.fetch(cache_key, expires_in: 5.minutes) do
            fetch_mine_companies_data(companies_scope)
          end
        rescue StandardError => e
          Rails.logger.error("[CompaniesController#mine] Cache error: #{e.message}")
          companies_data = fetch_mine_companies_data(companies_scope)
        end

        render json: companies_data
      end

      # GET /api/v1/companies/compare?ids=101,202
      # Public, current snapshots for at most 3 companies. Do not accept
      # browser-supplied paid entitlements or return private contact details.
      def comparison_snapshots
        raw = params[:ids]
        unless raw.is_a?(String) && raw.bytesize.between?(1, 64)
          return render json: { error: 'ids must be a comma-separated list of 1 to 3 company IDs' },
                        status: :unprocessable_entity
        end

        tokens = raw.split(',', -1).map(&:strip)
        unless tokens.length.between?(1, ::Companies::ComparisonSnapshotService::MAX_COMPANIES) &&
               tokens.all? { |token| token.match?(/\A[1-9]\d{0,17}\z/) }
          return render json: { error: 'ids must contain 1 to 3 valid positive company IDs' },
                        status: :unprocessable_entity
        end

        requested_ids = tokens.map(&:to_i).uniq
        response.headers['Cache-Control'] = 'private, no-store'
        render json: ::Companies::ComparisonSnapshotService.call(ids: requested_ids), status: :ok
      end

      # GET /api/v1/companies/:id
      def show
        return render json: { error: 'Company not found' }, status: :not_found unless publicly_accessible_company?(@company)

        render json: { company: cached_company_detail_payload(@company) }, status: :ok
      end

      # GET /api/v1/companies/by_slug/:slug
      def show_by_slug
        company = find_company_by_id_or_slug(params[:slug])
        return render json: { error: 'Company not found' }, status: :not_found unless publicly_accessible_company?(company)

        render json: { company: cached_company_detail_payload(company) }, status: :ok
      end

      # GET /api/v1/companies/:id/categories
      def categories
        cats = @company.categories.select(:id, :name, :seo_url, :status, :featured, :created_at, :updated_at)
        render json: { categories: cats.as_json }, status: :ok
      end

      # GET /api/v1/companies/:id/catalog?category=slug-or-id
      def catalog
        category_value = params[:category].presence
        category = if category_value.to_s.match?(/\A\d+\z/)
                     @company.categories.active.find_by(id: category_value)
                   else
                     @company.categories.active.find_by(seo_url: category_value)
                   end

        return render json: { error: 'Category not found for company' }, status: :not_found unless category

        cache_key = "company_catalog_v1:#{@company.id}:#{category.id}"
        payload = Rails.cache.fetch(cache_key, expires_in: 5.minutes) do
          CompanyCatalogBuilder.new(company: @company, category: category).call
        end

        render json: serialize_catalog_payload(payload), status: :ok
      rescue StandardError => e
        Rails.logger.error(
          "[CompaniesController#catalog] request_id=#{request.request_id} " \
          "company_id=#{@company&.id} category=#{params[:category]} " \
          "error=#{e.class}: #{e.message}"
        )
        render json: {
          error: 'Catalog temporarily unavailable',
          code: 'CATALOG_UNAVAILABLE',
          request_id: request.request_id
        }, status: :internal_server_error
      end

      # GET /api/v1/companies/:id/catalog/showcase?tab=all&limit=5
      def catalog_showcase
        tab = params[:tab].presence || 'all'
        limit = params[:limit].present? ? params[:limit].to_i : 5

        result = Catalog::ShowcaseQuery.new(
          company: @company,
          tab: tab,
          limit: limit
        ).call

        render json: result, status: :ok
      rescue StandardError => e
        Rails.logger.error(
          "[CompaniesController#catalog_showcase] request_id=#{request.request_id} " \
          "company_id=#{@company&.id} tab=#{params[:tab]} " \
          "error=#{e.class}: #{e.message}"
        )
        render json: {
          code: 'CATALOG_SHOWCASE_ERROR',
          message: 'Erro ao carregar vitrine de produtos e serviços',
          request_id: request.request_id
        }, status: :internal_server_error
      end

      # GET /api/v1/companies/:id/services/:slug
      # Somente dados reais e públicos. Reviews de empresa/categoria não são atribuídas ao serviço.
      def service_detail
        return render json: { code: 'NOT_FOUND', message: 'Empresa não encontrada' }, status: :not_found unless @company
        return render json: { code: 'NOT_FOUND', message: 'Empresa indisponível' }, status: :not_found unless @company.status.to_s == 'active'

        service = @company.company_services.active_status.includes(:category, :cover_image_attachment, images_attachments: :blob).find_by(slug: params[:slug])
        return render json: { code: 'NOT_FOUND', message: 'Serviço não encontrado' }, status: :not_found unless service

        options = Rails.application.routes.default_url_options.dup
        options[:port] = 3001 if Rails.env.development? && options[:host] == 'localhost'
        gallery = service.images_attachments.map do |attachment|
          { id: attachment.id, url: Rails.application.routes.url_helpers.rails_storage_proxy_url(attachment, options) }
        end
        image_urls = gallery.map { |image| image[:url] }
        cover_url = Rails.application.routes.url_helpers.rails_storage_proxy_url(service.cover_image, options) if service.cover_image.attached?

        reviews_scope = Review.approved_only.where(
          company_id: @company.id, reviewable_type: 'CompanyService', reviewable_id: service.id
        )
        reviews_count = reviews_scope.count
        reviews_avg = reviews_count.positive? ? reviews_scope.average(:rating).to_f.round(1) : nil
        review_counts = reviews_scope.group(:rating).count
        reviews = reviews_scope.includes(:user).order(created_at: :desc).limit(6).map do |review|
          {
            id: review.id,
            rating: review.rating.to_f,
            headline: review.headline,
            comment: review.comment,
            author: review.public_reviewer_name,
            created_at: review.created_at.iso8601
          }
        end

        render json: {
          data: {
            id: service.id,
            company_id: @company.id,
            name: service.name,
            slug: service.slug,
            category_id: service.category_id,
            category: service.category && {
              id: service.category.id,
              name: service.category.name,
              slug: service.category.seo_url
            },
            description: service.description,
            price_from: service.price_from&.to_f,
            coverage: service.coverage,
            status: service.status,
            image_url: cover_url || image_urls.first,
            cover_image_url: cover_url,
            images: gallery,
            image_urls: image_urls,
            video_links: service.video_links,
            review_summary: {
              count: reviews_count,
              average: reviews_avg,
              distribution: (1..5).to_h { |rating| [rating, review_counts.sum { |score, qty| score.to_f.round == rating ? qty : 0 }] }
            },
            reviews: reviews,
            created_at: service.created_at,
            updated_at: service.updated_at
          }
        }, status: :ok
      rescue StandardError => e
        Rails.logger.error("[CompaniesController#service_detail] company_id=#{@company&.id} error=#{e.class}: #{e.message}")
        render json: { code: 'SERVICE_ERROR', message: 'Erro ao carregar detalhes do serviço' }, status: :internal_server_error
      end


      # GET /api/v1/companies/:id/feature_access
      def feature_access
        authorize @company, :feature_access?

        render json: feature_access_payload(@company), status: :ok
      rescue Pundit::NotAuthorizedError
        render json: {
          error: 'Unauthorized',
          reason: 'User is not a member of this company'
        }, status: :forbidden
      rescue StandardError => e
        Rails.logger.error("[CompaniesController#feature_access] company_id=#{@company&.id} error=#{e.class}: #{e.message}")
        render json: {
          error: 'Unable to determine feature access',
          features: nil,
          metadata: {
            fallback_timestamp: Time.current.iso8601
          }
        }, status: :internal_server_error
      end

      # GET /api/v1/companies/:id/social_proof
      def social_proof
        limit = params[:limit].to_i
        limit = 3 if limit <= 0
        limit = [limit, 10].min

        unless @company.can_use_social_proof?
          return render json: empty_social_proof_payload(@company, limit: limit), status: :ok
        end

        cache_key = Review.social_proof_cache_key(@company.id, limit: limit)
        payload = Rails.cache.fetch(cache_key, expires_in: 20.minutes) do
          base_scope = @company.reviews.includes(:user).for_social_proof
          selected = base_scope.limit(limit)

          {
            company_id: @company.id,
            company_slug: @company.slug,
            total_featured_reviews: base_scope.count,
            generated_at: Time.current.iso8601,
            reviews: selected.map { |review| social_proof_review_payload(review) }
          }
        end

        render json: payload, status: :ok
      end

      # POST /api/v1/companies
      def create
        Rails.logger.info '[Audit] Initing company creation'

        requested_category_ids = Array(params.dig(:company, :category_ids)).map(&:to_i).uniq
        existing_category_ids = ::Category.where(id: requested_category_ids).pluck(:id)
        if requested_category_ids.any? && (requested_category_ids - existing_category_ids).any?
          return render json: { error: 'validation_error', message: 'Revise os campos destacados.', errors: ['Selecione categorias válidas.'], field_errors: { category_ids: ['Selecione categorias válidas.'] } }, status: :unprocessable_entity
        end

        # Public web/PWA submissions register a pending claim, never active ownership.
        applicant = nil
        unless current_user
          unless ActiveModel::Type::Boolean.new.cast(params[:terms_accepted]) &&
                 ActiveModel::Type::Boolean.new.cast(params[:declaration_accepted])
            return render_error_response(
              message: 'Aceite os termos e confirme a veracidade dos dados.',
              status: :unprocessable_entity, code: 'CONSENT_REQUIRED'
            )
          end

          applicant = params.require(:applicant).permit(:name, :email, :phone, :relationship)
          applicant[:email] = applicant[:email].to_s.strip.downcase
          if applicant[:name].to_s.strip.length < 3 ||
             !applicant[:email].match?(URI::MailTo::EMAIL_REGEXP) ||
             applicant[:phone].to_s.gsub(/\D/, '').length < 10 ||
             applicant[:relationship].blank?
            return render_error_response(
              message: 'Informe nome, e-mail, telefone e vínculo do responsável.',
              status: :unprocessable_entity, code: 'INVALID_APPLICANT'
            )
          end
        end

        @company = ::Company.new(company_params)

        # Injeta localização da borda (Cloudflare) se não fornecida e verificada
        if @edge_location.present?
          @company.city = @edge_location[:city] if @company.city.blank?
          @company.state = @edge_location[:state] if @company.state.blank?

          # Log para auditoria se a localização foi injetada pela borda
          if @edge_verified
            Rails.logger.info "[Audit] Edge Verified Location applied to Company ID #{@company.id}: #{@company.city}/#{@company.state}"
          end
        end

        unless current_user&.admin?
          @company.status = 'pending'
          @company.moderation_status = 'pending_review'
          @company.submitted_at = Time.current
        end

        if params[:company][:logo].present?
          Rails.logger.info "[Audit] Company logo detected in request for new company: #{@company.name}"
        end

        begin
          ::Company.transaction do
            if @company.save
              # Track event
              Analytics::TrackEventService.call(
                company_id: @company.id,
                user: current_user,
                event_type: 'company_created',
                metadata: request_metadata.merge(
                  status: @company.status,
                  city: @company.city,
                  state: @company.state
                )
              )

              if current_user
                Analytics::PostHogService.capture(
                  'company_registered',
                  {
                    company_id: @company.id,
                    company_name: @company.name,
                    city: @company.city,
                    state: @company.state,
                    status: @company.status,
                    plan_tier: @company.respond_to?(:inferred_plan_tier) ? @company.inferred_plan_tier : 'free',
                    company_segment: @company.respond_to?(:project_types) ? @company.project_types&.join(',') : nil
                  },
                  distinct_id: current_user.posthog_distinct_id
                )
              end

              Rails.logger.info "[Audit] Company created successfully: ID #{@company.id}, Name: #{@company.name}"

              if @company.logo.attached?
                Rails.logger.info "[Audit] Photo Flow: Company logo attached successfully for ID #{@company.id}"
              end

              # Company applications never receive active ownership before review and email proof.
              if current_user&.admin?
                @company.company_members.create!(user: current_user, role: :owner, status: :active)
              else
                applicant_user = current_user
                unless applicant_user
                  applicant_user = User.find_by(email: applicant[:email])
                  if applicant_user && (applicant_user.admin? || applicant_user.blocked? || applicant_user.rejected?)
                    @company.errors.add(:base, 'Responsável não elegível para o cadastro público.')
                    raise ActiveRecord::RecordInvalid, @company
                  end
                  unless applicant_user
                    random_password = "Aa1!#{SecureRandom.urlsafe_base64(32)}"
                    applicant_user = User.new(
                      name: applicant[:name].to_s.strip,
                      email: applicant[:email],
                      password: random_password,
                      password_confirmation: random_password,
                      role: 'company',
                      status: :pending,
                      approved_by_admin: false,
                      city: @company.city,
                      state: @company.state,
                      terms_accepted: true,
                      terms_accepted_at: Time.current,
                      public_name_consent: false,
                      display_full_name_consent: false,
                      review_name_consent: false,
                      lgpd_name_consent: false,
                      confirmed_at: nil
                    )
                    applicant_user.skip_confirmation_notification!
                    applicant_user.save!
                  end
                end

                if current_user
                  @company.company_members.create!(
                    user: applicant_user, role: :owner, status: :pending
                  )
                end
                @company.company_access_requests.create!(
                  user: applicant_user,
                  status: 'pending',
                  contact_email: current_user&.email || applicant[:email],
                  contact_phone: applicant && applicant[:phone].to_s.gsub(/\D/, ''),
                  message: current_user ? 'Cadastro pelo aplicativo: titularidade pendente.' :
                    'Cadastro pelo aplicativo: responsável sem sessão; titularidade e e-mail pendentes.'
                )
              end

              begin
                AdminUser.find_each do |admin|
                  NotificationMailer.admin_alert(
                    admin.email,
                    'Nova empresa cadastrada',
                    "Empresa #{@company.name} criada com status pendente em #{Time.current}"
                  ).deliver_later
                end

                # Send confirmation email to company
                ::CompanyMailer.registration_received(@company).deliver_later
              rescue StandardError => e
                Rails.logger.warn "[Audit] Notification failure: #{e.message}"
              end

              company_json = {
                id: @company.id,
                slug: @company.slug,
                name: @company.name,
                description: @company.description,
                website: @company.website,
                phone: @company.phone,
                address: @company.address,
                state: @company.state,
                city: @company.city,
                status: @company.status,
                featured: @company.featured,
                verified: @company.verified
              }
              render json: { company: company_json }, status: :created
            else
              Rails.logger.warn "[Audit] Company creation failed: #{@company.errors.full_messages.join(', ')}"
              render json: { error: 'validation_error', message: 'Revise os campos destacados.', errors: @company.errors.full_messages, field_errors: @company.errors.to_hash(true) }, status: :unprocessable_entity
            end
          end
        rescue ActiveRecord::RecordNotUnique
          render_error_response(
            message: 'Este CNPJ já está cadastrado. Solicite acesso ao perfil existente.',
            status: :conflict, code: 'COMPANY_ALREADY_EXISTS'
          )
        rescue ActiveRecord::RecordInvalid => e
          Rails.logger.error "[Audit] RecordInvalid during company creation: #{e.message}"
          render json: { errors: [e.message] }, status: :unprocessable_entity
        rescue StandardError => e
          Rails.logger.error "[Audit] Critical error creating company: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
          render json: { error: 'Internal Server Error' }, status: :internal_server_error
        end
      end

      # PATCH/PUT /api/v1/companies/:id
      def update
        Rails.logger.info "[Audit] Updating company ID #{@company.id}. User: #{current_user&.id}"

        if params[:company][:logo].present?
          Rails.logger.info "[Audit] Photo Flow: New logo upload detected for Company ID #{@company.id}"
        end

        was_ready = @company.ready_for_activation?

        if @company.update(company_params)
          # Track profile completion
          if !was_ready && @company.ready_for_activation? && current_user
            Analytics::PostHogService.capture(
              'company_profile_completed',
              {
                company_id: @company.id,
                company_name: @company.name,
                plan_tier: @company.respond_to?(:inferred_plan_tier) ? @company.inferred_plan_tier : 'free'
              },
              distinct_id: current_user.posthog_distinct_id
            )
          end

          if @company.logo.attached? && params[:company][:logo].present?
            Rails.logger.info "[Audit] Photo Flow: Company logo updated successfully for ID #{@company.id}"
          end

          company_json = {
            id: @company.id,
            slug: @company.slug,
            name: @company.name,
            description: @company.description,
            website: @company.website,
            phone: @company.phone,
            address: @company.address,
            state: @company.state,
            city: @company.city,
            status: @company.status,
            featured: @company.featured,
            verified: @company.verified
          }
          render json: { company: company_json }, status: :ok
        else
          Rails.logger.warn "[Audit] Company update failed for ID #{@company.id}: #{@company.errors.full_messages.join(', ')}"
          render json: { errors: @company.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # DELETE /api/v1/companies/:id
      def destroy
        @company.destroy
        head :no_content
      end

      # GET /api/v1/companies/:id/analytics/historical
      def analytics_historical
        days = (params[:days] || 30).to_i
        render json: { data: generate_historical_data(@company, days) }
      end

      # GET /api/v1/companies/:id/analytics/reviews
      def analytics_reviews
        render json: reviews_data
      end

      # GET /api/v1/companies/:id/analytics/competitors
      def analytics_competitors
        render json: competitors_data
      end

      # GET /api/v1/companies/:id/analytics/traffic
      def analytics_traffic
        render json: traffic_data
      end

      # GET /api/v1/companies/states
      def states
        states = Locations::BrLocations.states.map { |state| state['acronym'] }
        render_location_catalog(
          { states: states },
          etag: "states-#{Locations::BrLocations.revision}",
          publicly_cacheable: public_location_request?
        )
      end

      # GET /api/v1/companies/cities
      def cities
        state = params[:state].to_s.strip.upcase
        valid_state = state.present? && Locations::BrLocations.valid_state?(state)
        cities = state.present? ? Locations::BrLocations.cities_for(state) : []
        render_location_catalog(
          { cities: cities },
          etag: "cities-#{state}-#{Locations::BrLocations.revision}",
          publicly_cacheable: valid_state && public_location_request?
        )
      end

      # GET /api/v1/companies/locations
      def locations
        valid_ufs = Locations::BrLocations.states.map { |s| s['acronym'] }
        locations = ::Company.active
                             .where('UPPER(TRIM(state)) IN (?)', valid_ufs)
                             .where("NULLIF(TRIM(city), '') IS NOT NULL")
                             .distinct
                             .pluck(:state, :city)
                             .map { |state, city| { state: state.to_s.strip.upcase, city: city.to_s.strip } }
                             .uniq
                             .sort_by { |loc| [loc[:state], loc[:city]] }
        render json: { locations: locations }
      end

      private

      def public_location_request?
        request.get? && request.headers['Cookie'].blank? && request.authorization.blank?
      end

      def render_location_catalog(payload, etag:, publicly_cacheable:)
        unless publicly_cacheable
          response.set_header('Cache-Control', 'private, no-store, no-cache, max-age=0')
          response.headers.delete('ETag')
          return render json: payload
        end

        response.set_header('X-Locations-Version', Locations::BrLocations.revision)
        expires_in 1.day, public: true, stale_while_revalidate: 7.days
        cache_directives = response.headers['Cache-Control'].to_s.split(',').map(&:strip).reject(&:blank?)
        cache_directives << 's-maxage=86400' unless cache_directives.any? { |value| value.start_with?('s-maxage=') }
        response.headers['Cache-Control'] = cache_directives.join(', ')
        render json: payload if stale?(etag: etag, public: true)
      end

      def serialize_catalog_payload(payload)
        {
          company: {
            id: @company.id,
            name: @company.name,
            slug: @company.slug,
            logo_url: @company.logo_url,
            city: @company.city,
            state: @company.state,
            rating_avg: @company.rating_avg,
            rating_count: @company.rating_count,
            allows_competitor_suggestions: @company.allows_competitor_suggestions?
          },
          category: payload[:category].as_json(only: %i[id name seo_url description short_description]),
          products: payload[:products].map { |product| product.as_json(include_specs: true) },
          services: payload[:services].as_json(only: %i[id name slug description price_from coverage]),
          suggested_products: payload[:suggested_products].map { |product| product.as_json(include_specs: true) },
          related_categories: payload[:related_categories],
          similar_companies: payload[:similar_companies]
        }
      end

      def admin_requester?
        return false unless respond_to?(:request) && request.present?

        current_user.present? && current_user.respond_to?(:admin?) && current_user.admin?
      rescue StandardError
        false
      end

      def effective_index_fields(source_params = params)
        requested = source_params[:fields].to_s
        return requested if %w[card map].include?(requested)
        return 'detail' if requested == 'detail' && admin_requester?

        'card'
      end

      def per_page_param(source_params = params)
        per_page = source_params[:per_page].to_i
        return Paginatable::DEFAULT_PER_PAGE if per_page <= 0

        max_allowed = effective_index_fields(source_params) == 'map' ? 100 : 50
        [per_page, max_allowed].min
      end

      def sanitized_index_query_params
        query_params = params.to_unsafe_h.symbolize_keys
        query_params[:fields] = effective_index_fields
        query_params[:allow_any_status] = admin_requester?
        query_params[:status] = 'active' unless admin_requester?
        query_params
      end

      def fetch_companies_data
        retries = 0
        begin
          @companies = ::Companies::CompanySearchQuery.call(sanitized_index_query_params)

          if ActiveModel::Type::Boolean.new.cast(params[:mine])
            @companies = @companies.joins(:company_members).where(company_members: { user_id: current_user.id })
          end

          # Apply pagination if page parameter is present
          if params[:page].present?
            paginated = paginate(@companies)
            set_pagination_headers(paginated)
            unless ActiveModel::Type::Boolean.new.cast(params[:mine])
              expires_in 5.minutes, public: true, stale_while_revalidate: 1.day
            end

            companies_json = paginated.map do |company|
              company_json_attributes(company)
            end

            {
              data: companies_json,
              meta: { pagination: pagination_metadata(paginated) }
            }
          else
            unless ActiveModel::Type::Boolean.new.cast(params[:mine])
              expires_in 5.minutes, public: true, stale_while_revalidate: 1.day
            end
            @companies.map do |company|
              company_json_attributes(company)
            end
          end
        rescue ActiveRecord::StatementInvalid, ActiveRecord::ConnectionNotEstablished => e
          if (retries += 1) <= 3
            Rails.logger.warn("Transient database error in CompaniesController#index, retrying (#{retries}/3): #{e.message}")
            sleep(0.1 * retries)
            retry
          end
          raise e
        end
      end

      def generate_cache_key(params)
        lat = params[:latitude] || params[:lat]
        lng = params[:longitude] || params[:lng]
        normalized_q = params[:q].present? ? ActiveSupport::Inflector.transliterate(params[:q].to_s).downcase.strip.squeeze(' ') : nil
        effective_status = admin_requester? ? params[:status] : 'active'
        filters = {
          status: effective_status,
          featured: params[:featured],
          verified: params[:verified],
          state: params[:state],
          city: params[:city],
          scope_coverage: params[:scope_coverage],
          include_serving: params[:include_serving],
          serves_state: params[:serves_state],
          serves_city: params[:serves_city],
          category_id: params[:category_id],
          category_ids: params[:category_ids],
          min_rating: params[:min_rating],
          has_reviews: params[:has_reviews],
          whatsapp_enabled: params[:whatsapp_enabled],
          financing_enabled: params[:financing_enabled],
          q: normalized_q,
          sort: params[:sort],
          limit: params[:limit].present? ? [params[:limit].to_i, ::Companies::CompanySearchQuery::MAX_LIMIT].min : nil,
          page: params[:page],
          per_page: params[:page].present? ? per_page_param(params) : nil,
          fields: effective_index_fields(params),
          mine: ActiveModel::Type::Boolean.new.cast(params[:mine]) ? "user:#{current_user&.id}" : nil,
          latitude: normalized_cache_float(lat),
          longitude: normalized_cache_float(lng),
          radius_km: normalized_cache_float(params[:radius_km])
        }.compact

        filters[:category_ids] = normalized_cache_list(params[:category_ids], numeric: true)
        filters[:state] = normalized_cache_list(params[:state])
        filters[:city] = normalized_cache_list(params[:city])
        filters[:serves_state] = normalized_cache_list(params[:serves_state])
        filters[:serves_city] = normalized_cache_list(params[:serves_city])

        filter_hash = Digest::MD5.hexdigest(filters.sort.to_h.to_json)
        "companies:index:v8:#{::Company.companies_list_cache_version}:#{filter_hash}"
      end

      def normalized_cache_float(value)
        return if value.blank?

        number = Float(value.to_s, exception: false)
        number&.finite? ? number.round(5) : nil
      end

      def normalized_cache_list(value, numeric: false)
        values = Array(value).flat_map { |entry| entry.to_s.split(',') }
        values = values.map { |entry| numeric ? Integer(entry, exception: false) : entry.strip }
        values.compact.reject { |entry| entry.respond_to?(:empty?) && entry.empty? }.uniq.sort
      end

      def cache_ttl_for_params(params)
        # Shorter TTL for user-specific queries
        return 5.minutes if params[:mine] || params[:q].present?

        # Longer TTL for static lists
        return 1.hour if params[:featured] || params[:verified]

        # Default TTL
        15.minutes
      end

      def fetch_mine_companies_data(scope)
        scope.map do |company|
          {
            id: company.id,
            name: company.name,
            slug: company.slug,
            city: company.city,
            state: company.state,
            logo_url: company.logo_url,
            plan_tier: company.respond_to?(:inferred_plan_tier) ? company.inferred_plan_tier : 'free',
            category: company.categories.first&.name,
            status: company.status,
            verified: company.verified
          }
        end
      end

      def feature_access_payload(company)
        plan_tier = company.respond_to?(:inferred_plan_tier) ? company.inferred_plan_tier : 'free'
        plan_info = {
          id: company.plan&.id,
          name: company.plan&.name,
          tier: plan_tier
        }
        {
          features: feature_access_entries_for_api(company),
          plan: plan_info,
          plan_details: plan_info,
          subscription: feature_access_subscription_payload(company),
          metadata: {
            timestamp: Time.current.iso8601,
            version: 1,
            cache_ttl_seconds: 300
          }
        }
      end

      def feature_access_entries_for_api(company)
        raw_access = company.respond_to?(:feature_access) ? company.feature_access : {}
        raw_access.transform_values do |entry|
          payload = entry.respond_to?(:dup) ? entry.dup : {}
          payload['state'] = 'locked' if payload['state'] == 'hidden'
          payload
        end
      end

      def feature_access_subscription_payload(company)
        subscription = ::Billing::CompanySubscription.find_by(company_id: company.id)

        {
          status: subscription&.status || (company.respond_to?(:plan_status) ? company.plan_status : nil) || 'inactive',
          current_period_start: subscription&.current_period_start&.iso8601,
          current_period_end: subscription&.current_period_end&.iso8601,
          trial_end: subscription&.trial_end&.iso8601,
          canceled_at: subscription&.canceled_at&.iso8601
        }
      end

      # Serializer usado pelos endpoints de busca, listagem e destaques (index/featured)
      def company_json_attributes(company)
        case effective_index_fields
        when 'map'
          company_map_attributes(company)
        when 'detail'
          company_detail_payload(company)
        else
          CompanyCardSerializer.new(company).as_json
        end
      end

      def company_map_attributes(company)
        {
          id: company.id,
          slug: company.slug,
          name: company.name,
          latitude: company.latitude&.to_f,
          longitude: company.longitude&.to_f,
          rating_avg: company.rating_avg,
          rating_count: company.rating_count,
          verified: company.verified,
          logo_url: company.logo_url,
          city: company.city,
          state: company.state,
          sponsored: company.respond_to?(:sponsored) && company.sponsored,
          distance_km: company.has_attribute?(:distance_km) ? company.distance_km : nil,
          whatsapp_enabled: company.respond_to?(:whatsapp_enabled) && company.whatsapp_enabled,
          whatsapp_url: company.respond_to?(:whatsapp_url) ? company.whatsapp_url : nil,
          financing_enabled: company.respond_to?(:financing_enabled) && company.financing_enabled,
          category_id: company.respond_to?(:category_id) ? company.category_id : nil
        }
      end

      def cached_company_detail_payload(company)
        # Microsecond precision ensures a CTA toggle in the same second cannot reuse stale profile data.
        cache_key = "company_detail_payload_v3/#{company.id}/#{company.updated_at.utc.iso8601(6)}/#{company.plan&.updated_at&.utc&.iso8601(6)}"
        Rails.cache.fetch(cache_key, expires_in: 2.minutes) do
          company_detail_payload(company)
        end
      end

      def company_detail_payload(company)
        serialized_company = CompanySerializer.new(company).as_json
        serialized_company.merge(
          status: company.status,
          featured: company.featured,
          verified: company.verified,
          certifications: company.certifications,
          working_hours: company.working_hours,
          payment_methods: company.payment_methods,
          buttons: Rails.cache.fetch("company_buttons/#{company.id}/#{company.updated_at.to_i}",
                                     expires_in: 5.minutes) do
            company.company_buttons.active.ordered.select(:label, :url,
                                                          :button_type).as_json(only: %i[label url button_type])
          end,
          ctas: [],
          cta_whatsapp_enabled: company.respond_to?(:cta_whatsapp_enabled) ? company.cta_whatsapp_enabled : nil,
          cta_whatsapp_url: company.respond_to?(:cta_whatsapp_url) ? company.cta_whatsapp_url : nil,
          p2p_chat_enabled: p2p_chat_enabled_for(company),
          whatsapp_button_style_json: company.respond_to?(:whatsapp_button_style_json) ? company.whatsapp_button_style_json : nil,
          plan_status: company.respond_to?(:plan_status) ? company.plan_status : nil,
          plan_id: company.respond_to?(:plan_id) ? company.plan_id : nil,
          has_paid_plan: company.respond_to?(:has_paid_plan?) ? company.has_paid_plan? : false,
          plan_features: company.respond_to?(:effective_plan_features) ? company.effective_plan_features : {},
          feature_access: company.respond_to?(:feature_access) ? company.feature_access : {},
          social_proof_enabled: company.respond_to?(:social_proof_enabled) ? company.social_proof_enabled : false,
          can_use_social_proof: company.can_use_social_proof?,
          featured_products: company.respond_to?(:featured_products_for_public) ? company.featured_products_for_public : [],
          project_types: company.project_types || [],
          services_offered: company.services_offered || [],
          services: company.services_offered || [],
          coverage_states: company.coverage_state_list,
          coverage_cities: company.coverage_city_list,
          local_solar_path: ::Locations::CoverageNormalizer.local_solar_path(company.state, company.city),
          comparison_profile: company.respond_to?(:comparison_profile) ? company.comparison_profile : {},
          seo_metadata: {
            json_ld: {
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: company.name
            }.tap do |ld|
              if company.reviews_count.positive? && company.reviews_average.present?
                ld[:aggregateRating] = {
                  '@type': 'AggregateRating',
                  ratingValue: company.reviews_average,
                  reviewCount: company.reviews_count,
                  bestRating: '5',
                  worstRating: '1'
                }
              end
            end
          }
        )
      end

      def company_verified_badge_url(company)
        return nil unless company.respond_to?(:verified_badge_url)

        company.verified_badge_url
      rescue StandardError => e
        Rails.logger.error("Error serializing verified badge URL for company #{company.id}: #{e.message}")
        nil
      end

      def p2p_chat_enabled_for(company)
        company.respond_to?(:p2p_chat_enabled) ? company.p2p_chat_enabled : false
      end

      def company_badges_payload(company)
        badges = if company.association(:badges).loaded?
                   company.badges.select(&:active?).sort_by { |badge| badge.position || Float::INFINITY }
                 else
                   company.badges.active.order(position: :asc)
                 end

        badges.filter_map do |badge|
          {
            id: badge.id,
            name: badge.name,
            year: badge.year,
            edition: badge.edition,
            public_slug: badge.public_slug,
            image_url: badge.image_url
          }
        rescue StandardError => e
          Rails.logger.error("Error serializing badge #{badge&.id} for company #{company.id}: #{e.message}")
          nil
        end
      end

      def company_params
        permitted = [
          :name, :description, :website, :phone, :address, :state, :city, :country_code,
          :founded_year, :employees_count,
          :cnpj, :email, :email_public, :instagram, :facebook, :linkedin,
          :working_hours, :payment_methods, :certifications,
          :whatsapp, :whatsapp_enabled, :whatsapp_url,
          :cta_whatsapp_enabled, :cta_whatsapp_url,
          :logo, :coverage_states, :coverage_cities,
          { whatsapp_button_style_json: %i[
              variant bg_color text_color border_color
              hover_bg_color icon_color rounded_px
            ],
            project_types: [], services_offered: [], category_ids: [],
            coverage_state_codes: [], coverage_city_names: [] }
        ]

        permitted << :primary_category_id
        permitted += %i[featured status verified plan_id plan_status social_proof_enabled] if current_user&.admin?

        if current_user.nil?
          # Public applicants cannot request administrative or paid attributes.
          permitted = [
            :name, :description, :website, :phone, :cnpj, :email, :email_public,
            :state, :city, { category_ids: [] }
          ]
        end
        attrs = params.require(:company).permit(*permitted)
        attrs[:whatsapp_enabled] = attrs[:cta_whatsapp_enabled] if attrs.key?(:cta_whatsapp_enabled) && !attrs.key?(:whatsapp_enabled)
        attrs[:whatsapp_url] = attrs[:cta_whatsapp_url] if attrs.key?(:cta_whatsapp_url) && !attrs.key?(:whatsapp_url)
        attrs.except(:cta_whatsapp_enabled, :cta_whatsapp_url)
      end

      def set_company
        @company = find_company_by_id_or_slug(params[:id])
        render json: { error: 'Company not found' }, status: :not_found unless @company
      end

      def ensure_publicly_accessible_company!
        return if publicly_accessible_company?(@company)

        render json: { error: 'Company not found' }, status: :not_found
      end

      def reviews_data
        # Use @company if already set by before_action
        company = @company || find_company_by_id_or_slug(params[:id])
        return { error: 'Company not found' } unless company

        # Use preloaded reviews if available, or just the association
        reviews = company.reviews.includes(:user)
        distribution = reviews.group(:rating).count
        {
          total_reviews: company.reviews_count,
          average_rating: company.reviews_average,
          rating_distribution: {
            5 => distribution[5.0] || 0,
            4 => distribution[4.0] || 0,
            3 => distribution[3.0] || 0,
            2 => distribution[2.0] || 0,
            1 => distribution[1.0] || 0
          },
          recent_reviews: reviews.order(created_at: :desc).limit(10).map do |review|
            {
              id: review.id,
              rating: review.rating,
              comment: review.comment,
              user_name: review.user&.name || 'Anônimo',
              created_at: review.created_at,
              verified: review.verified
            }
          end,
          sentiment_analysis: calculate_sentiment(reviews)
        }
      rescue ActiveRecord::RecordNotFound
        { error: 'Company not found' }
      end

      def competitors_data
        company = Company.find(params[:id])
        category_id = params[:category_id]
        competitors = Company
                      .joins(:categories)
                      .where(categories: { id: category_id })
                      .where.not(id: company.id)
                      .where(status: 'active')
                      .order(rating_avg: :desc)
                      .limit(10)
        total_companies = competitors.count
        company_position = competitors.index { |c| c.rating_avg <= company.rating_avg } || total_companies
        collection_for_peers = ([company] + competitors).uniq(&:id)
        max_reviews = collection_for_peers.map { |c| c.try(:reviews_count).to_i }.max.to_f
        max_reviews = 1.0 if max_reviews.zero?
        {
          competitors: competitors.map.with_index(1) do |competitor, index|
            {
              company_id: competitor.id,
              company_name: competitor.name,
              rating: competitor.rating_avg || 0,
              reviews_count: competitor.reviews_count || 0,
              market_position: index,
              category_share: calculate_market_share(competitor, category_id)
            }
          end,
          company_position: company_position + 1,
          total_competitors: total_companies,
          comparison_peers: collection_for_peers.map do |c|
            {
              company_id: c.id,
              company_name: c.name,
              execution: ((c.rating_avg || 0).to_f * 20).round(2),
              innovation: (((c.try(:reviews_count) || 0).to_f / max_reviews) * 100).round(2),
              presence: (c.try(:profile_views_count) || c.try(:reviews_count) || 0).to_i,
              current: c.id == company.id
            }
          end
        }
      rescue ActiveRecord::RecordNotFound
        { error: 'Company not found' }
      end

      def traffic_data
        days = params[:days]&.to_i || 30
        sources = generate_traffic_sources(@company, days)
        { sources: sources }
      end

      def calculate_sentiment(reviews)
        positive = reviews.where('rating >= ?', 4).count
        negative = reviews.where('rating <= ?', 2).count
        total = reviews.count
        {
          positive_percentage: total.positive? ? (positive.to_f / total * 100).round(2) : 0,
          negative_percentage: total.positive? ? (negative.to_f / total * 100).round(2) : 0
        }
      end

      def calculate_market_share(company, category_id)
        total_reviews = ::Company.joins(:categories).where(categories: { id: category_id }).sum(:reviews_count)
        company_reviews = company.reviews_count || 0
        total_reviews.positive? ? (company_reviews.to_f / total_reviews * 100).round(2) : 0
      end

      def generate_traffic_sources(company, days)
        from_time = days.to_i.days.ago.beginning_of_day
        to_time = Time.current.end_of_day

        payload = Analytics::AttributionQuery.call(company_id: company.id, from_time: from_time, to_time: to_time, limit: 100)
        total = payload[:summary][:visits].to_i
        payload[:channels].map do |row|
          { source: row[:source], visits: row[:visits], percentage: total.positive? ? (row[:visits].to_f / total * 100).round(2) : 0,
            conversion_rate: row[:conversion_rate] }
        end
      end

      def generate_historical_data(company, days)
        days = days.to_i
        from_day = days.days.ago.to_date
        to_day = Date.current

        by_day = CompanyDailyStat
                 .for_company(company.id)
                 .for_days(from_day, to_day)
                 .order(:day)
                 .index_by(&:day)

        (from_day..to_day).map do |day|
          stat = by_day[day]
          views = stat&.profile_views.to_i
          clicks = stat&.cta_clicks.to_i + stat&.whatsapp_clicks.to_i

          {
            date: day.to_s,
            views: views,
            clicks: clicks
          }
        end
      end

      def normalize_source(metadata)
        Analytics::AttributionClassifier.call(metadata)[:source]
      end

      def social_proof_review_payload(review)
        {
          id: review.id,
          rating: review.rating.to_f,
          comment: review.comment.to_s,
          featured: review.featured,
          display_order: review.display_order,
          status: review.status,
          created_at: review.created_at,
          reply: review.active_reply,
          replied_at: review.active_replied_at,
          user: {
            name: review.public_reviewer_name
          }
        }
      end

      def empty_social_proof_payload(company, limit:)
        {
          company_id: company.id,
          company_slug: company.slug,
          total_featured_reviews: 0,
          generated_at: Time.current.iso8601,
          limit: limit,
          reviews: []
        }
      end

      def authorize_company_update!
        return if performed?
        return if current_user&.admin?

        if company_user_authorized_for_target_company?
          return if company_active?(@company)

          render_error_response(
            message: 'Company account is not active',
            status: :forbidden,
            code: 'COMPANY_INACTIVE'
          )
          return
        end

        render_error_response(
          message: 'Not authorized to manage this company',
          status: :forbidden,
          code: 'FORBIDDEN'
        )
      end

      def authorize_company_scope!
        return if performed?
        return if current_user&.role.in?(%w[admin review])

        if company_user_authorized_for_target_company?
          unless company_active?(@company)
            render json: { error: 'Company account is not active' }, status: :forbidden
            return
          end
          return
        end

        Rails.logger.warn(
          "[AccessDenied] analytics user=#{current_user&.id} role=#{current_user&.role} " \
          "company_id=#{current_user&.company_id} target_company=#{@company&.id} " \
          "has_membership=#{current_user&.active_membership_for?(@company&.id)} path=#{request.path}"
        )
        render json: { error: 'Forbidden' }, status: :forbidden
      end

      def company_user_authorized_for_target_company?
        return false unless current_user&.company_user?
        return false unless @company&.id

        current_user.company_id == @company.id || current_user.active_membership_for?(@company.id)
      end

      def company_active?(company)
        return false unless company
        return company.active_status? if company.respond_to?(:active_status?)

        company.status.to_s == 'active'
      end

      def publicly_accessible_company?(company)
        return false unless company
        return true if company_active?(company)
        return true if current_user&.admin?

        return false unless current_user&.company_user?

        current_user.company_id == company.id || current_user.active_membership_for?(company.id)
      end

      def find_company_by_id_or_slug(raw_id)
        normalized_raw = raw_id.to_s.strip
        return nil if normalized_raw.blank?

        Rails.logger.info "[CompaniesController] Searching for company with raw_id: #{normalized_raw}"

        company = find_company_by_slug(normalized_raw)
        return company if company

        candidate_id = normalized_raw[/\A\d+\z/] || normalized_raw[/\A(\d+)-/, 1]
        if candidate_id.present?
          company = ::Company.includes(:badges).find_by(id: candidate_id)
          Rails.logger.info "[CompaniesController] Found by ID (#{candidate_id}): #{company&.name}" if company
        end

        Rails.logger.warn "[CompaniesController] Company NOT FOUND for: #{normalized_raw}" if company.nil?
        company
      end

      def find_company_by_slug(raw_slug)
        return nil unless ::Company.column_names.include?('slug')

        company = ::Company.includes(:badges).find_by(slug: raw_slug)
        company ||= ::Company.includes(:badges).find_by(slug: raw_slug.downcase) if raw_slug.downcase != raw_slug
        Rails.logger.info "[CompaniesController] Found by slug (#{raw_slug}): #{company.name}" if company
        company
      end

      # ── Profile View Counter ─────────────────────────────────────────────────

      public

      # GET /api/v1/companies/:id/views_count
      # Público — sem autenticação. Resultado em cache Redis por 5 minutos.
      def views_count
        count = Rails.cache.fetch(
          "company_profile_views:#{@company.id}",
          expires_in: Analytics::CompanyProfileViewTracker::CACHE_TTL
        ) do
          CompanyProfileView.for_company(@company.id).count
        end

        render json: { views_count: count }
      rescue StandardError => e
        Rails.logger.error("[CompaniesController#views_count] #{e.message}")
        render json: { views_count: 0 }
      end

      # POST /api/v1/companies/:id/track_view
      # Público — sem autenticação. Registra visualização com deduplicação.
      def track_view
        result = Analytics::CompanyProfileViewTracker.track(
          company_id:   @company.id,
          request:      request,
          current_user: current_user
        )

        render json: { tracked: result.tracked, reason: result.reason }
      rescue StandardError => e
        Rails.logger.error("[CompaniesController#track_view] #{e.message}")
        render json: { tracked: false, reason: 'error' }
      end
    end
  end
end
